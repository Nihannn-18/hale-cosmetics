package lk.halecosmetics.backend.booking;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.EntityManager;
import lk.halecosmetics.backend.auth.CustomerRepository;
import lk.halecosmetics.backend.auth.CustomerResolver;
import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.NotFoundException;

// Consultation outcomes and the gate they open (rule R1). The owner records what they decided after a consultation, may take
// it back, and the most recent outcome that has not been revoked says whether the customer may request a treatment.
@Service
public class ConsultationService {

	private final ConsultationRecordRepository records;
	private final AppointmentRepository appointments;
	private final CustomerRepository customers;
	private final CustomerResolver resolver;
	private final EntityManager entityManager;

	public ConsultationService(ConsultationRecordRepository records, AppointmentRepository appointments,
			CustomerRepository customers, CustomerResolver resolver, EntityManager entityManager) {
		this.records = records;
		this.appointments = appointments;
		this.customers = customers;
		this.resolver = resolver;
		this.entityManager = entityManager;
	}

	// The appointment row is locked for the whole transaction, so two requests to record the same consultation's outcome
	// cannot both succeed. Recording the outcome of a confirmed consultation also completes it.
	@Transactional
	public ConsultationRecordResponse record(ConsultationOutcomeRequest request) {
		Appointment appointment = appointments.findForUpdateById(request.appointmentId())
				.orElseThrow(() -> new NotFoundException("That appointment does not exist."));
		if (appointment.getType() != AppointmentType.CONSULTATION) {
			throw new ConflictException("NOT_A_CONSULTATION", "Only a consultation has an outcome.");
		}
		if (!appointment.getStatus().allowsOutcome()) {
			throw new ConflictException("INVALID_STATUS_TRANSITION", "An appointment that is " + appointment.getStatus().label()
					+ " cannot have an outcome recorded.");
		}
		if (records.existsByAppointmentId(appointment.getId())) {
			throw new ConflictException("OUTCOME_ALREADY_RECORDED", "An outcome has already been recorded for this consultation.");
		}
		if (appointment.getStatus() == AppointmentStatus.CONFIRMED) {
			appointment.complete();
		}
		ConsultationRecord record = records.saveAndFlush(ConsultationRecord.of(appointment, request.outcome(), request.notes()));
		// created_at is filled in by the database, so read the saved row back to show the same time it stored.
		entityManager.refresh(record);
		return ConsultationRecordResponse.from(record);
	}

	@Transactional
	public ConsultationRecordResponse revoke(Long id, String reason) {
		ConsultationRecord record = records.findForUpdateById(id)
				.orElseThrow(() -> new NotFoundException("That consultation record does not exist."));
		if (record.isRevoked()) {
			throw new ConflictException("ALREADY_REVOKED", "This outcome has already been revoked.");
		}
		record.revoke(reason);
		return ConsultationRecordResponse.from(record);
	}

	// Rule R1 for one customer record.
	@Transactional(readOnly = true)
	public Eligibility eligibilityOf(Long customerId) {
		return Eligibility.decide(records.findByCustomerIdOrderByCreatedAtDescIdDesc(customerId));
	}

	// What the logged-in customer is told. An account switched off after it logged in is 401, as everywhere under /me; an
	// account with no customer record simply has no consultation.
	@Transactional(readOnly = true)
	public EligibilityResponse mine(Long userId) {
		Eligibility eligibility = resolver.loggedInCustomer(userId).map(customer -> eligibilityOf(customer.getId()))
				.orElseGet(() -> Eligibility.decide(java.util.List.of()));
		return EligibilityResponse.from(eligibility);
	}

	@Transactional(readOnly = true)
	public AdminEligibilityResponse ofCustomer(Long customerId) {
		if (!customers.existsById(customerId)) {
			throw new NotFoundException("That customer does not exist.");
		}
		return AdminEligibilityResponse.from(customerId, eligibilityOf(customerId));
	}

}
