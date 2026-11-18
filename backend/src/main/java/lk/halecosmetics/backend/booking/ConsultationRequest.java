package lk.halecosmetics.backend.booking;

import java.time.Instant;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Future;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lk.halecosmetics.backend.auth.ContactDetails;

// What the website sends to ask for a consultation. There is deliberately no status, type, confirmed time or resource: the
// server decides all of them (rule R2: a request is not a booking), and a field like that is simply not read. The
// requested time is only what the customer would like; no clash is checked until the owner confirms.
public record ConsultationRequest(
		@Valid ContactDetails customer,
		Long serviceId,
		@NotNull(message = "Choose a date and time.") @Future(message = "Choose a date and time in the future.") Instant requestedStart,
		@Size(max = 1000, message = "The notes must be 1000 characters or fewer.") String notes) {

	// Notes that are only spaces count as not given.
	public ConsultationRequest {
		notes = notes == null || notes.trim().isEmpty() ? null : notes.trim();
	}

}
