package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;
import java.time.LocalDate;

import com.fasterxml.jackson.annotation.JsonInclude;

// A payment as the invoice shows it. The reference is the bank transfer's and is left out when there is none.
public record PaymentResponse(
		PaymentMethod method,
		BigDecimal amount,
		LocalDate paidOn,
		@JsonInclude(JsonInclude.Include.NON_NULL) String reference) {

	static PaymentResponse from(Payment payment) {
		return new PaymentResponse(payment.getMethod(), payment.getAmount(), payment.getPaidOn(), payment.getReference());
	}

}
