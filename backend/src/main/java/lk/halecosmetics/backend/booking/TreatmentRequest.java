package lk.halecosmetics.backend.booking;

import java.time.Instant;

import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// What the website sends to ask for a treatment. Only a logged-in customer who passed the consultation gate (rule R1) gets
// through. There is deliberately no customer block (the account's own record is used), status, type, confirmed time or
// resource: a field like that is simply not read (rule R2: a request is not a booking).
public record TreatmentRequest(
		@NotNull(message = "Choose a treatment.") Long serviceId,
		@NotNull(message = "Choose a date and time.") @Future(message = "Choose a date and time in the future.") Instant requestedStart,
		@Size(max = 1000, message = "The notes must be 1000 characters or fewer.") String notes) {

	// Notes that are only spaces count as not given.
	public TreatmentRequest {
		notes = notes == null || notes.trim().isEmpty() ? null : notes.trim();
	}

}
