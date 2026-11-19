package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.orders.BankProperties;
import lk.halecosmetics.backend.orders.Order;
import lk.halecosmetics.backend.orders.PaymentPreference;

// Turns an invoice (with its lines and payments) and the business settings into the InvoiceDocument the template prints. Every
// figure on it is the invoice's own, formatted and never worked out again (rule R7), and the status is the stored one that the
// payments gave (rule R4). Part of the design's layout lives here and not in the template: the delivery fee is a row of the totals
// (the invoice holds it as its last line), and a void invoice's balance is "not collectable".
final class InvoiceDocuments {

	private static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");

	private InvoiceDocuments() {
	}

	static InvoiceDocument from(Invoice invoice, List<InvoiceLine> lines, List<Payment> payments, BusinessProperties business,
			BankProperties bank, String logoDataUri) {
		boolean isVoid = invoice.getStatus() == InvoiceStatus.VOID;
		Order order = invoice.getOrder();

		// The delivery fee is held as the invoice's last line ("Delivery"); the design shows it in the totals, so it is taken out of
		// the table and shown there. Only when the order's fee and the line agree, so a product that happens to be called Delivery
		// is never mistaken for it.
		List<InvoiceLine> shown = new ArrayList<>(lines);
		BigDecimal fee = null;
		if (order != null && order.getDeliveryFee().signum() > 0 && !shown.isEmpty()) {
			InvoiceLine last = shown.get(shown.size() - 1);
			if (last.getDescription().equals("Delivery") && last.getQuantity() == 1 && last.getUnitPrice().compareTo(order.getDeliveryFee()) == 0) {
				fee = last.getLineTotal();
				shown.remove(shown.size() - 1);
			}
		}
		// The invoice's own subtotal, less the delivery fee when that has been taken out of the table to be a row of its own.
		BigDecimal subtotal = fee == null ? invoice.getSubtotal() : invoice.getSubtotal().subtract(fee);

		BigDecimal paid = payments.stream().map(Payment::getAmount).reduce(new BigDecimal("0.00"), BigDecimal::add);
		boolean bankTransfer = order == null || order.getPaymentPreference() == PaymentPreference.BANK_TRANSFER;

		return new InvoiceDocument(
				logoDataUri,
				business.displayName(),
				businessLines(business),
				billedTo(invoice.getCustomer(), order),
				invoice.getInvoiceNo(),
				InvoiceFormat.day(invoice.getIssueDate()),
				isVoid ? "Voided " + InvoiceFormat.day(invoice.getUpdatedAt().atZone(COLOMBO).toLocalDate()) : null,
				order != null ? "Order reference" : "Booking reference",
				order != null ? order.getOrderNo() : invoice.getAppointment().getRefNo(),
				documentType(invoice),
				InvoiceFormat.statusWord(invoice.getStatus()),
				toneOf(invoice.getStatus()),
				isVoid,
				shown.stream().map(line -> new InvoiceDocument.Line(line.getDescription(), String.valueOf(line.getQuantity()),
						InvoiceFormat.rupees(line.getUnitPrice()), InvoiceFormat.rupees(line.getLineTotal()))).toList(),
				InvoiceFormat.rupees(subtotal),
				fee == null ? null : InvoiceFormat.rupees(fee),
				invoice.getDiscount().signum() > 0 ? InvoiceFormat.MINUS + " " + InvoiceFormat.rupees(invoice.getDiscount()) : null,
				InvoiceFormat.rupees(invoice.getTotal()),
				paymentRows(payments, isVoid),
				isVoid ? "Not collectable — voided" : InvoiceFormat.rupees(invoice.balance(paid)),
				order == null ? "Cash or bank transfer" : (order.getPaymentPreference() == PaymentPreference.BANK_TRANSFER ? "Bank transfer" : "Cash"),
				bankTransfer && !isVoid && bank.isConfigured()
						? List.of(bank.name(), "Account name: " + bank.accountName(), "Account no: " + bank.accountNumber(), "Reference: " + invoice.getInvoiceNo())
						: null,
				isVoid ? invoice.getVoidedReason() : null,
				business.invoiceTerms(),
				footerLine(business));
	}

	private static List<String> businessLines(BusinessProperties business) {
		List<String> found = new ArrayList<>(business.addressLines());
		if (business.phone() != null) {
			found.add(business.phone());
		}
		if (business.email() != null) {
			found.add(business.email());
		}
		if (business.registrationNumber() != null) {
			found.add("Reg. no. " + business.registrationNumber());
		}
		return found;
	}

	// Name, phone, email and address: whichever the customer has. A delivery order prints where it was sent when the customer has no
	// address of their own.
	private static List<String> billedTo(Customer customer, Order order) {
		List<String> found = new ArrayList<>();
		found.add(customer.getFullName());
		found.add(customer.getPhone());
		if (customer.getEmail() != null && !customer.getEmail().isBlank()) {
			found.add(customer.getEmail());
		}
		String address = customer.getAddress() != null && !customer.getAddress().isBlank() ? customer.getAddress()
				: order != null ? order.getDeliveryAddress() : null;
		if (address != null && !address.isBlank()) {
			found.add(address);
		}
		return found;
	}

	private static String documentType(Invoice invoice) {
		if (invoice.getOrder() != null) {
			return "Product order";
		}
		return switch (invoice.getAppointment().getType()) {
			case CONSULTATION -> "Consultation";
			case TREATMENT -> "Treatment";
		};
	}

	private static String toneOf(InvoiceStatus status) {
		return switch (status) {
			case UNPAID -> "plain";
			case PARTIALLY_PAID -> "gold";
			case PAID -> "forest";
			case VOID -> "clay";
		};
	}

	// One row per recorded payment. A void invoice with none still shows the design's "Amount paid  Rs. 0".
	private static List<InvoiceDocument.PaymentRow> paymentRows(List<Payment> payments, boolean isVoid) {
		if (payments.isEmpty() && isVoid) {
			return List.of(new InvoiceDocument.PaymentRow("Amount paid", InvoiceFormat.rupees(new BigDecimal("0.00"))));
		}
		return payments.stream().map(InvoiceDocuments::paymentRow).toList();
	}

	private static InvoiceDocument.PaymentRow paymentRow(Payment payment) {
		String reference = payment.getReference() == null ? "" : " (" + payment.getReference() + ")";
		return new InvoiceDocument.PaymentRow("Amount paid — " + InvoiceFormat.shortDay(payment.getPaidOn()) + ", "
				+ InvoiceFormat.methodWord(payment.getMethod()) + reference, InvoiceFormat.rupees(payment.getAmount()));
	}

	// "HALE Cosmetics & Aesthetics · No. 12, Galle Road · 0777654756": whatever is known, joined with a middle dot.
	private static String footerLine(BusinessProperties business) {
		List<String> parts = new ArrayList<>();
		parts.add(business.displayName());
		parts.addAll(business.addressLines().isEmpty() ? List.of() : List.of(String.join(", ", business.addressLines())));
		if (business.phone() != null) {
			parts.add(business.phone());
		}
		return String.join(" · ", parts);
	}

}
