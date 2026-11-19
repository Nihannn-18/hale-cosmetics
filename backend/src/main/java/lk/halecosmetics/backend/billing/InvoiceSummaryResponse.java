package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;
import java.time.LocalDate;

// One row of the invoice history: the design's columns (invoice, customer, issued, total, balance, payment status) and what
// is needed to open the invoice, the customer and the order or appointment it came from.
public record InvoiceSummaryResponse(
		Long id,
		String invoiceNo,
		InvoiceStatus status,
		LocalDate issueDate,
		Long customerId,
		String customerName,
		String customerPhone,
		InvoiceSource source,
		BigDecimal total,
		BigDecimal paid,
		BigDecimal balance) {

	static InvoiceSummaryResponse from(Invoice invoice, BigDecimal paid) {
		return new InvoiceSummaryResponse(invoice.getId(), invoice.getInvoiceNo(), invoice.getStatus(), invoice.getIssueDate(),
				invoice.getCustomer().getId(), invoice.getCustomer().getFullName(), invoice.getCustomer().getPhone(),
				InvoiceSource.of(invoice), invoice.getTotal(), paid, invoice.balance(paid));
	}

}
