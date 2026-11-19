package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// The body of POST /admin/invoices/{id}/payments: what was paid and how. The date is today (Colombo) when left out, and the
// reference is the bank transfer's, left out when blank. Nothing else is read: not a status, not a paid amount, not a balance.
// Those follow from the payments (rule R4), so there is nothing here to tamper with.
public record PaymentRequest(
		@NotNull(message = "Choose how it was paid.") PaymentMethod method,
		@NotNull(message = "Enter the amount.") @DecimalMin(value = "0", inclusive = false, message = "The amount must be more than nothing.")
		@Digits(integer = 10, fraction = 2, message = "Use at most 10 digits and 2 decimals.") BigDecimal amount,
		LocalDate paidOn,
		@Size(max = 100, message = "The reference must be 100 characters or fewer.") String reference) {

	public PaymentRequest {
		reference = reference == null || reference.isBlank() ? null : reference.trim();
	}

}
