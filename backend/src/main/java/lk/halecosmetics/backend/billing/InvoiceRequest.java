package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;

// The body of POST /admin/invoices: which order or appointment to invoice (exactly one) and an optional discount. Nothing else
// is read: not a total, not a line, not a status, not a number (rule R7), so there is nothing here to tamper with.
public record InvoiceRequest(
		Long orderId,
		Long appointmentId,
		@DecimalMin(value = "0", message = "The discount cannot be negative.")
		@Digits(integer = 10, fraction = 2, message = "Use at most 10 digits and 2 decimals.") BigDecimal discount) {
}
