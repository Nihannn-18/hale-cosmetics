package lk.halecosmetics.backend.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.common.BaseEntity;

// What the owner decided after a consultation (rule R1). One record per consultation. The customer's most recent record that
// has not been revoked says whether they may request treatments. The notes are the owner's alone and are never sent to a
// customer.
@Entity
@Table(name = "consultation_records")
public class ConsultationRecord extends BaseEntity {

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "appointment_id", nullable = false)
	private Appointment appointment;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "customer_id", nullable = false)
	private Customer customer;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 15)
	private ConsultationOutcome outcome;

	@Column(columnDefinition = "text")
	private String notes;

	@Column(nullable = false)
	private boolean revoked;

	@Column(name = "revoked_reason", length = 500)
	private String revokedReason;

	protected ConsultationRecord() {
		// JPA needs a no-argument constructor
	}

	// The record belongs to the customer the consultation was for.
	static ConsultationRecord of(Appointment appointment, ConsultationOutcome outcome, String notes) {
		ConsultationRecord record = new ConsultationRecord();
		record.appointment = appointment;
		record.customer = appointment.getCustomer();
		record.outcome = outcome;
		record.notes = notes;
		return record;
	}

	// The owner takes the outcome back. It stays on the record with the reason, but no longer decides anything.
	void revoke(String reason) {
		if (revoked) {
			throw new IllegalStateException("This outcome has already been revoked.");
		}
		revoked = true;
		revokedReason = reason;
	}

	public Appointment getAppointment() {
		return appointment;
	}

	public Customer getCustomer() {
		return customer;
	}

	public ConsultationOutcome getOutcome() {
		return outcome;
	}

	public String getNotes() {
		return notes;
	}

	public boolean isRevoked() {
		return revoked;
	}

	public String getRevokedReason() {
		return revokedReason;
	}

}
