package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

import lk.halecosmetics.backend.auth.Customer;

// An invoice as the owner reads it: the document (customer, lines, totals) and the bill (what has been paid and what is owed),
// kept apart. Money is a string with two decimals. `balance` is what is still owed; a void invoice owes nothing though its
// payments stay on the record. `voidedReason` is left out unless the invoice is void.
public record InvoiceResponse(
		Long id,
		String invoiceNo,
		InvoiceStatus status,
		LocalDate issueDate,
		CustomerRef customer,
		InvoiceSource source,
		List<LineResponse> lines,
		BigDecimal subtotal,
		BigDecimal discount,
		BigDecimal total,
		BigDecimal paid,
		BigDecimal balance,
		List<PaymentResponse> payments,
		@JsonInclude(JsonInclude.Include.NON_NULL) String voidedReason) {

	public record CustomerRef(Long id, String fullName, String phone, @JsonInclude(JsonInclude.Include.NON_NULL) String email) {

		static CustomerRef of(Customer customer) {
			return new CustomerRef(customer.getId(), customer.getFullName(), customer.getPhone(), customer.getEmail());
		}

	}

	public record LineResponse(String description, int quantity, BigDecimal unitPrice, BigDecimal lineTotal) {

		static LineResponse from(InvoiceLine line) {
			return new LineResponse(line.getDescription(), line.getQuantity(), line.getUnitPrice(), line.getLineTotal());
		}

	}

	static InvoiceResponse from(Invoice invoice, List<InvoiceLine> lines, List<Payment> payments) {
		BigDecimal paid = payments.stream().map(Payment::getAmount).reduce(new BigDecimal("0.00"), BigDecimal::add);
		return new InvoiceResponse(invoice.getId(), invoice.getInvoiceNo(), invoice.getStatus(), invoice.getIssueDate(),
				CustomerRef.of(invoice.getCustomer()), InvoiceSource.of(invoice), lines.stream().map(LineResponse::from).toList(),
				invoice.getSubtotal(), invoice.getDiscount(), invoice.getTotal(), paid, invoice.balance(paid),
				payments.stream().map(PaymentResponse::from).toList(), invoice.getVoidedReason());
	}

}
