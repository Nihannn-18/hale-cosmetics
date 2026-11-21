package lk.halecosmetics.backend.booking;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.EntityManager;
import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.auth.CustomerResolver;
import lk.halecosmetics.backend.catalog.AestheticService;
import lk.halecosmetics.backend.catalog.AestheticServiceRepository;
import lk.halecosmetics.backend.catalog.ServiceKind;
import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.common.Normalise;
import lk.halecosmetics.backend.common.NotFoundException;
import lk.halecosmetics.backend.common.PageResponse;

// The rules of asking for an appointment live here, not in the controller. A request is not a booking (rule R2): it is
// saved as REQUESTED with no confirmed time and no resource, and nothing in the request can change that.
@Service
public class BookingService {

	private static final String NO_MATCH = "No booking matches that reference and phone number.";

	// A preferred time further away than this is almost certainly a mistake.
	private static final Duration FURTHEST_AHEAD = Duration.ofDays(365);

	private final AppointmentRepository appointments;
	private final AestheticServiceRepository services;
	private final CustomerResolver customers;
	private final ConsultationService consultations;
	private final EntityManager entityManager;

	public BookingService(AppointmentRepository appointments, AestheticServiceRepository services,
			CustomerResolver customers, ConsultationService consultations, EntityManager entityManager) {
		this.appointments = appointments;
		this.services = services;
		this.customers = customers;
		this.consultations = consultations;
		this.entityManager = entityManager;
	}

	// One all-or-nothing unit (@Transactional): the guest customer and the appointment are saved together, and a refused
	// request leaves no half-saved guest behind. userId is the logged-in user, or null for a guest.
	@Transactional
	public AppointmentResponse requestConsultation(ConsultationRequest request, Long userId) {
		Optional<Customer> account = customers.accountCustomer(userId);
		if (account.isEmpty() && request.customer() == null) {
			throw new InvalidRequestException("customer", "Enter your name, phone number and email.");
		}
		requireNotTooFarAhead(request.requestedStart());
		AestheticService service = consultationService(request.serviceId());

		Customer customer = account.orElseGet(() -> customers.guest(request.customer()));
		Appointment appointment = Appointment.request(String.format("BKG-%06d", appointments.nextRefNumber()), customer,
				AppointmentType.CONSULTATION, service, request.requestedStart(), request.notes());
		appointments.saveAndFlush(appointment);
		// created_at is filled in by the database, so read the saved row back to show the same time it stored.
		entityManager.refresh(appointment);

		return AppointmentResponse.from(appointment);
	}

	// Asking for a treatment (rule R1, the consultation gate). Only a logged-in customer whose most recent consultation outcome
	// that has not been revoked says SUITABLE gets through; anyone else is refused and nothing is saved. Booking a consultation
	// never unlocks a treatment, only the owner's recorded outcome does. Past the gate it is still only a request (rule R2).
	@Transactional
	public AppointmentResponse requestTreatment(TreatmentRequest request, Long userId) {
		Optional<Customer> account = customers.loggedInCustomer(userId);
		requireNotTooFarAhead(request.requestedStart());
		AestheticService service = treatmentService(request.serviceId());

		Eligibility gate = account.map(customer -> consultations.eligibilityOf(customer.getId()))
				.orElseGet(() -> Eligibility.decide(List.of()));
		if (!gate.eligible()) {
			throw new ConflictException("TREATMENT_REQUIRES_CONSULTATION", gateMessage(gate.reason()));
		}

		Appointment appointment = Appointment.request(String.format("BKG-%06d", appointments.nextRefNumber()), account.get(),
				AppointmentType.TREATMENT, service, request.requestedStart(), request.notes());
		appointments.saveAndFlush(appointment);
		entityManager.refresh(appointment);
		return AppointmentResponse.from(appointment);
	}

	private static String gateMessage(EligibilityReason reason) {
		return switch (reason) {
			case NO_CONSULTATION -> "You need a consultation before a treatment can be requested.";
			case NOT_SUITABLE -> "After your consultation this treatment was not found suitable. Please contact us to talk it through.";
			case FOLLOW_UP_NEEDED -> "You need another consultation before a treatment can be requested.";
			case REVOKED -> "You need a new consultation before a treatment can be requested.";
		};
	}

	private AestheticService treatmentService(Long serviceId) {
		return services.findByIdAndActiveTrue(serviceId).filter(service -> service.getKind() == ServiceKind.TREATMENT)
				.orElseThrow(() -> new InvalidRequestException("serviceId", "Choose a treatment."));
	}

	private static void requireNotTooFarAhead(Instant requestedStart) {
		if (requestedStart.isAfter(Instant.now().plus(FURTHEST_AHEAD))) {
			throw new InvalidRequestException("requestedStart", "Choose a date within the next year.");
		}
	}

	// This endpoint only ever makes consultations. A treatment is asked for through its own endpoint, which checks the
	// consultation gate (rule R1), so a treatment named here would be a way round it and is refused. With no service named
	// the seeded consultation is used, so the appointment has a duration and a price to invoice.
	private AestheticService consultationService(Long serviceId) {
		if (serviceId == null) {
			return services.findByActiveTrueAndKindOrderByIdAsc(ServiceKind.CONSULTATION).stream().findFirst().orElse(null);
		}
		AestheticService service = services.findByIdAndActiveTrue(serviceId)
				.orElseThrow(() -> new InvalidRequestException("serviceId", "Choose a consultation."));
		if (service.getKind() != ServiceKind.CONSULTATION) {
			throw new InvalidRequestException("serviceId",
					"Choose a consultation. A treatment is requested from its own page.");
		}
		return service;
	}

	// The guest lookup. It needs the reference AND the phone, and every miss (no such booking, a different phone, no phone,
	// a phone that is not a phone) gives the same answer, so nobody can find out which part was wrong.
	@Transactional(readOnly = true)
	public AppointmentResponse lookup(String refNo, String phone) {
		String wantedPhone = Normalise.phone(phone);
		if (wantedPhone == null) {
			throw new NotFoundException(NO_MATCH);
		}
		return appointments.findWithDetailsByRefNo(normalisedReference(refNo))
				.filter(appointment -> wantedPhone.equals(appointment.getCustomer().getPhone()))
				.map(AppointmentResponse::from).orElseThrow(() -> new NotFoundException(NO_MATCH));
	}

	// A logged-in customer's own history, newest first. Only the appointments of their own customer record.
	@Transactional(readOnly = true)
	public PageResponse<AppointmentSummaryResponse> myAppointments(Long userId, int page, int size) {
		Sort newestFirst = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
		Page<Appointment> found = customers.loggedInCustomer(userId)
				.map(customer -> appointments.findByCustomerId(customer.getId(), PageRequest.of(page, size, newestFirst)))
				.orElseGet(() -> Page.empty(PageRequest.of(page, size)));
		return PageResponse.from(found.map(AppointmentSummaryResponse::from));
	}

	// People type the reference with spaces or in lower case: bkg-000123 finds BKG-000123.
	private static String normalisedReference(String refNo) {
		return refNo == null ? "" : refNo.trim().toUpperCase(Locale.ROOT);
	}

}
