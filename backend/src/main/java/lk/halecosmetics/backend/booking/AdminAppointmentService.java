package lk.halecosmetics.backend.booking;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.common.NotFoundException;
import lk.halecosmetics.backend.common.PageResponse;

// The owner's side of booking: find requests, read one, and act on it. Only the owner's Confirm books an appointment (rule R2),
// and a confirm or a reschedule may never take a time another confirmed appointment holds on the same resource (rule R3).
@Service
public class AdminAppointmentService {

	// The business day is the Colombo day: a request for 23:59 in Colombo belongs to that date, not the next.
	static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");

	private static final String INVALID_STATUS_TRANSITION = "INVALID_STATUS_TRANSITION";
	private static final String APPOINTMENT_CLASH = "APPOINTMENT_CLASH";
	private static final String NOT_FOUND = "That appointment does not exist.";

	// How long an appointment lasts when the owner gives no end and there is no service to say (a consultation with none).
	private static final int DEFAULT_MINUTES = 30;

	// A calendar view is a day, a week or a month; longer than this is a mistake.
	private static final Duration LONGEST_CALENDAR_RANGE = Duration.ofDays(62);

	private static final DateTimeFormatter CLOCK = DateTimeFormatter.ofPattern("HH:mm").withZone(COLOMBO);

	private final AppointmentRepository appointments;
	private final ResourceRepository resources;
	private final ConsultationRecordRepository records;

	public AdminAppointmentService(AppointmentRepository appointments, ResourceRepository resources,
			ConsultationRecordRepository records) {
		this.appointments = appointments;
		this.resources = resources;
		this.records = records;
	}

	// One appointment as the owner's page shows it: with the consultation gate (rule R1) beside it, that is the outcome recorded
	// for this consultation and whether its customer may now request a treatment.
	private AdminAppointmentResponse view(Appointment appointment) {
		ConsultationRecord record = appointment.getType() == AppointmentType.CONSULTATION
				? records.findByAppointmentId(appointment.getId()).orElse(null) : null;
		Eligibility eligibility = Eligibility
				.decide(records.findByCustomerIdOrderByCreatedAtDescIdDesc(appointment.getCustomer().getId()));
		return AdminAppointmentResponse.from(appointment, record, eligibility);
	}

	// --- reading -----------------------------------------------------------------------------------------------------

	@Transactional(readOnly = true)
	public PageResponse<AdminAppointmentSummaryResponse> list(AppointmentStatus status, AppointmentType type, LocalDate from,
			LocalDate to, int page, int size) {
		if (from != null && to != null && to.isBefore(from)) {
			throw new InvalidRequestException("to", "The end date must not be before the start date.");
		}
		Specification<Appointment> filters = Specification.unrestricted();
		if (status != null) {
			filters = filters.and(AppointmentSpecifications.hasStatus(status));
		}
		if (type != null) {
			filters = filters.and(AppointmentSpecifications.hasType(type));
		}
		if (from != null) {
			filters = filters.and(AppointmentSpecifications.askedFrom(from.atStartOfDay(COLOMBO).toInstant()));
		}
		if (to != null) {
			filters = filters.and(AppointmentSpecifications.askedBefore(to.plusDays(1).atStartOfDay(COLOMBO).toInstant()));
		}
		Sort newestFirst = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
		Page<Appointment> found = appointments.findAll(filters, PageRequest.of(page, size, newestFirst));
		return PageResponse.from(found.map(AdminAppointmentSummaryResponse::from));
	}

	@Transactional(readOnly = true)
	public AdminAppointmentResponse get(Long id) {
		return appointments.findWithAdminDetailsById(id).map(this::view)
				.orElseThrow(() -> new NotFoundException(NOT_FOUND));
	}

	// The confirmed appointments that overlap [from, to): from is included and to is not.
	@Transactional(readOnly = true)
	public List<CalendarEntryResponse> calendar(Instant from, Instant to) {
		if (!to.isAfter(from)) {
			throw new InvalidRequestException("to", "The end of the range must be after its start.");
		}
		if (Duration.between(from, to).compareTo(LONGEST_CALENDAR_RANGE) > 0) {
			throw new InvalidRequestException("to", "Ask for at most 62 days at a time.");
		}
		return appointments.findOnCalendar(from, to, AppointmentStatus.CONFIRMED).stream().map(CalendarEntryResponse::from).toList();
	}

	// --- acting ------------------------------------------------------------------------------------------------------

	// Booking it. With nothing sent: the time the customer asked for, the default staff member, the service's length.
	@Transactional
	public AdminAppointmentResponse confirm(Long id, ConfirmRequest request) {
		Appointment appointment = lock(id);
		requireAllowed(appointment, AppointmentAction.CONFIRM);
		Instant start = request.start() != null ? request.start() : appointment.getRequestedStart();
		Resource resource = request.resourceId() != null ? chosenResource(request.resourceId()) : defaultStaff();
		return place(appointment, AppointmentAction.CONFIRM, start, request.end(), resource);
	}

	// A new time for a confirmed appointment. It stays CONFIRMED, and the clash check runs again.
	@Transactional
	public AdminAppointmentResponse reschedule(Long id, RescheduleRequest request) {
		Appointment appointment = lock(id);
		requireAllowed(appointment, AppointmentAction.RESCHEDULE);
		Resource resource = request.resourceId() != null ? chosenResource(request.resourceId()) : appointment.getResource();
		return place(appointment, AppointmentAction.RESCHEDULE, request.start(), request.end(), resource);
	}

	@Transactional
	public AdminAppointmentResponse reject(Long id, String reason) {
		Appointment appointment = lock(id);
		requireAllowed(appointment, AppointmentAction.REJECT);
		appointment.reject(reason);
		return view(appointment);
	}

	@Transactional
	public AdminAppointmentResponse cancel(Long id, String reason) {
		Appointment appointment = lock(id);
		requireAllowed(appointment, AppointmentAction.CANCEL);
		appointment.cancel(reason);
		return view(appointment);
	}

	@Transactional
	public AdminAppointmentResponse complete(Long id) {
		Appointment appointment = lock(id);
		requireAllowed(appointment, AppointmentAction.COMPLETE);
		appointment.complete();
		return view(appointment);
	}

	// The appointment row is locked for the whole transaction, so the status that is checked here is still the status when it
	// is changed: two requests for the same action cannot both succeed.
	private Appointment lock(Long id) {
		return appointments.findForUpdateById(id).orElseThrow(() -> new NotFoundException(NOT_FOUND));
	}

	private void requireAllowed(Appointment appointment, AppointmentAction action) {
		AppointmentStatus current = appointment.getStatus();
		if (!current.allows(action)) {
			throw new ConflictException(INVALID_STATUS_TRANSITION,
					"An appointment that is " + current.label() + " cannot be " + action.done() + ".");
		}
	}

	// The part confirm and reschedule share: check the time, then (rule R3) lock the resource and check its diary, then book.
	// The locks are always taken in the same order, the appointment and then the resource, so two requests cannot wait on
	// each other for ever.
	private AdminAppointmentResponse place(Appointment appointment, AppointmentAction action, Instant start, Instant requestedEnd,
			Resource resource) {
		if (!start.isAfter(Instant.now())) {
			throw new InvalidRequestException("start", "Choose a time in the future.");
		}
		Instant end = requestedEnd != null ? requestedEnd : start.plus(Duration.ofMinutes(lengthInMinutes(appointment)));
		if (!end.isAfter(start)) {
			throw new InvalidRequestException("end", "The end must be after the start.");
		}

		resources.findForUpdateById(resource.getId());
		List<Appointment> clashes = appointments.findClashes(resource.getId(), start, end, appointment.getId(),
				AppointmentStatus.CONFIRMED);
		if (!clashes.isEmpty()) {
			throw clash(resource, clashes.get(0));
		}

		if (action == AppointmentAction.CONFIRM) {
			appointment.confirm(start, end, resource);
		} else {
			appointment.reschedule(start, end, resource);
		}
		try {
			appointments.saveAndFlush(appointment);
		} catch (DataIntegrityViolationException exception) {
			// The exclusion constraint is the backstop for a race the lock somehow did not stop.
			if (String.valueOf(exception.getMessage()).contains("ex_appt_no_overlap")) {
				throw new ConflictException(APPOINTMENT_CLASH, "That time was just taken. Choose another.");
			}
			throw exception;
		}
		return view(appointment);
	}

	private int lengthInMinutes(Appointment appointment) {
		return appointment.getService() == null ? DEFAULT_MINUTES : appointment.getService().getDurationMinutes();
	}

	private Resource chosenResource(Long resourceId) {
		return resources.findByIdAndActiveTrue(resourceId)
				.orElseThrow(() -> new InvalidRequestException("resourceId", "Choose a staff member or room that is in use."));
	}

	private Resource defaultStaff() {
		return resources.findByActiveTrueAndTypeOrderByIdAsc(ResourceType.STAFF).stream().findFirst()
				.orElseThrow(() -> new InvalidRequestException("resourceId", "There is no staff member to assign. Choose a resource."));
	}

	// Says what is already there, so the owner can choose another time: the resource, the hours, and whose appointment it is.
	private static ConflictException clash(Resource resource, Appointment taken) {
		return new ConflictException(APPOINTMENT_CLASH,
				resource.getName() + " is already booked from " + CLOCK.format(taken.getConfirmedStart()) + " to "
						+ CLOCK.format(taken.getConfirmedEnd()) + " (" + taken.getRefNo() + ", "
						+ taken.getCustomer().getFullName() + ").");
	}

}
