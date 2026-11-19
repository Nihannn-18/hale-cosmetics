package lk.halecosmetics.backend.billing;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.common.NotFoundException;
import lk.halecosmetics.backend.orders.BankProperties;

// The branded invoice as a PDF (A15): reads the invoice as it is now, turns it into the document the template prints, and draws
// it. Read-only: it never changes an invoice, and the same invoice in the same state is always the same file.
@Service
@Transactional(readOnly = true)
public class InvoicePdfService {

	private final InvoiceRepository invoices;
	private final InvoiceLineRepository lines;
	private final PaymentRepository payments;
	private final BusinessProperties business;
	private final BankProperties bank;
	private final InvoicePdfRenderer renderer;

	InvoicePdfService(InvoiceRepository invoices, InvoiceLineRepository lines, PaymentRepository payments, BusinessProperties business,
			BankProperties bank, InvoicePdfRenderer renderer) {
		this.invoices = invoices;
		this.lines = lines;
		this.payments = payments;
		this.business = business;
		this.bank = bank;
		this.renderer = renderer;
	}

	// An invoice's number and its PDF, for the response's file name.
	public record InvoicePdf(String invoiceNo, byte[] content) {
	}

	public InvoicePdf pdf(Long invoiceId) {
		Invoice invoice = invoices.findWithSourceById(invoiceId).orElseThrow(() -> new NotFoundException("That invoice does not exist."));
		InvoiceDocument document = InvoiceDocuments.from(invoice, lines.findByInvoiceIdOrderByIdAsc(invoiceId),
				payments.findByInvoiceIdOrderByPaidOnAscIdAsc(invoiceId), business, bank, renderer.logoDataUri());
		return new InvoicePdf(invoice.getInvoiceNo(), renderer.render(document, invoice.getIssueDate()));
	}

}
