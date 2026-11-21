package lk.halecosmetics.backend.booking;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// The body of POST /admin/consultations: which consultation, what the owner decided, and the owner's notes (optional, for the
// owner only).
public record ConsultationOutcomeRequest(
		@NotNull(message = "Choose the consultation.") Long appointmentId,
		@NotNull(message = "Choose an outcome.") ConsultationOutcome outcome,
		@Size(max = 4000, message = "The notes must be 4000 characters or fewer.") String notes) {

	// Notes that are only spaces count as not given.
	public ConsultationOutcomeRequest {
		notes = notes == null || notes.trim().isEmpty() ? null : notes.trim();
	}

}
