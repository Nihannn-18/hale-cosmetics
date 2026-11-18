package lk.halecosmetics.backend.booking;

import java.time.Instant;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.catalog.AestheticService;
import lk.halecosmetics.backend.common.BaseEntity;

// A consultation or a treatment the customer asked for. It starts as a request with no confirmed time and no resource
// (rule R2); the owner's confirmation, which comes with the owner's side of booking, is what gives it both.
@Entity
@Table(name = "appointments")
public class Appointment extends BaseEntity {

	@Column(name = "ref_no", nullable = false, length = 20)
	private String refNo;

	// LAZY: the customer is only loaded when something asks for it, not with every appointment.
	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "customer_id", nullable = false)
	private Customer customer;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 15)
	private AppointmentType type;

	// Required for a treatment, optional for a consultation.
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "service_id")
	private AestheticService service;

	// Only what the customer would like. Nothing is booked at this time.
	@Column(name = "requested_start", nullable = false)
	private Instant requestedStart;

	@Column(name = "confirmed_start")
	private Instant confirmedStart;

	@Column(name = "confirmed_end")
	private Instant confirmedEnd;

	// Who or what the appointment holds. Set only when it is confirmed.
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "resource_id")
	private Resource resource;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 15)
	private AppointmentStatus status;

	@Column(length = 1000)
	private String notes;

	// The owner's reason for a rejection or a cancellation. The customer is not shown it.
	@Column(name = "decision_reason", length = 500)
	private String decisionReason;

	protected Appointment() {
		// JPA needs a no-argument constructor
	}

	// Every appointment starts REQUESTED, with no confirmed time: there is no other way to make one (rule R2).
	public static Appointment request(String refNo, Customer customer, AppointmentType type, AestheticService service,
			Instant requestedStart, String notes) {
		Appointment appointment = new Appointment();
		appointment.refNo = refNo;
		appointment.customer = customer;
		appointment.type = type;
		appointment.service = service;
		appointment.requestedStart = requestedStart;
		appointment.status = AppointmentStatus.REQUESTED;
		appointment.notes = notes;
		return appointment;
	}

	// The owner's actions. Which ones are allowed is decided by AppointmentStatus.actions(); each of these refuses an illegal
	// one as a last line of defence, so no code path can break the lifecycle.

	// Booking it (rule R2): the only way an appointment gets a confirmed time and a resource. The caller has already checked
	// the diary (rule R3).
	void confirm(Instant start, Instant end, Resource resource) {
		require(AppointmentAction.CONFIRM);
		hold(start, end, resource);
		status = AppointmentStatus.CONFIRMED;
	}

	// A new time (and maybe resource) for a confirmed appointment. It stays CONFIRMED.
	void reschedule(Instant start, Instant end, Resource resource) {
		require(AppointmentAction.RESCHEDULE);
		hold(start, end, resource);
	}

	void reject(String reason) {
		require(AppointmentAction.REJECT);
		status = AppointmentStatus.REJECTED;
		decisionReason = reason;
	}

	// A cancelled appointment holds no time and no resource, so the diary has that time free again.
	void cancel(String reason) {
		require(AppointmentAction.CANCEL);
		confirmedStart = null;
		confirmedEnd = null;
		resource = null;
		status = AppointmentStatus.CANCELLED;
		decisionReason = reason;
	}

	void complete() {
		require(AppointmentAction.COMPLETE);
		status = AppointmentStatus.COMPLETED;
	}

	private void require(AppointmentAction action) {
		if (!status.allows(action)) {
			throw new IllegalStateException("An appointment that is " + status.label() + " cannot be " + action.done() + ".");
		}
	}

	private void hold(Instant start, Instant end, Resource resource) {
		this.confirmedStart = start;
		this.confirmedEnd = end;
		this.resource = resource;
	}

	public String getRefNo() {
		return refNo;
	}

	public Customer getCustomer() {
		return customer;
	}

	public AppointmentType getType() {
		return type;
	}

	public AestheticService getService() {
		return service;
	}

	public Instant getRequestedStart() {
		return requestedStart;
	}

	public Instant getConfirmedStart() {
		return confirmedStart;
	}

	public Instant getConfirmedEnd() {
		return confirmedEnd;
	}

	public Resource getResource() {
		return resource;
	}

	public String getDecisionReason() {
		return decisionReason;
	}

	public AppointmentStatus getStatus() {
		return status;
	}

	public String getNotes() {
		return notes;
	}

}
