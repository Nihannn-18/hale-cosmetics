package lk.halecosmetics.backend.billing;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// The body of PATCH /admin/invoices/{id}/void: the reason, which is kept on the record. Trimmed before it is checked, so a reason
// of spaces is no reason.
public record VoidRequest(
		@NotBlank(message = "Say why the invoice is being voided.")
		@Size(max = 300, message = "The reason must be 300 characters or fewer.") String reason) {

	public VoidRequest {
		reason = reason == null ? null : reason.trim();
	}

}
