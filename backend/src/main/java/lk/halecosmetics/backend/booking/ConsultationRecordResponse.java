package lk.halecosmetics.backend.booking;

import java.time.Instant;

import com.fasterxml.jackson.annotation.JsonInclude;

// A consultation record, for the owner only: it carries the owner's notes, which a customer is never shown.
public record ConsultationRecordResponse(
		Long id,
		Long appointmentId,
		Long customerId,
		ConsultationOutcome outcome,
		@JsonInclude(JsonInclude.Include.NON_NULL) String notes,
		boolean revoked,
		@JsonInclude(JsonInclude.Include.NON_NULL) String revokedReason,
		Instant createdAt) {

	static ConsultationRecordResponse from(ConsultationRecord record) {
		return new ConsultationRecordResponse(record.getId(), record.getAppointment().getId(), record.getCustomer().getId(),
				record.getOutcome(), record.getNotes(), record.isRevoked(), record.getRevokedReason(), record.getCreatedAt());
	}

}
