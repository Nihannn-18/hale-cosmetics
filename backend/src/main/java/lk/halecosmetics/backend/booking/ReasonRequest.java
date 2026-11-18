package lk.halecosmetics.backend.booking;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// The body of reject and cancel: why. The reason is kept on the record for the owner; the customer is not shown it.
public record ReasonRequest(
		@NotBlank(message = "Give a reason.") @Size(max = 500, message = "The reason must be 500 characters or fewer.") String reason) {

	// Text pasted in often has spaces around it.
	public ReasonRequest {
		reason = reason == null ? null : reason.trim();
	}

}
