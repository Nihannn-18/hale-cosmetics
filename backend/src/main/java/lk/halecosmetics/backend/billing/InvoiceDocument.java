package lk.halecosmetics.backend.billing;

import java.util.List;

// Everything the invoice template prints, already worked out and written in words (money as "Rs. 2,000", dates as "08 Nov 2026"),
// so the template only places it and holds no rule. A value that is not known is null or an empty list, and the template leaves
// that part out: the invoice never prints a blank or a placeholder. Built from an invoice by InvoiceDocuments.
record InvoiceDocument(
		String logoDataUri,
		String businessName,
		List<String> businessLines,
		List<String> billedTo,
		String invoiceNo,
		String issued,
		// "Voided 04 Nov 2026", only on a void invoice.
		String voided,
		String referenceLabel,
		String reference,
		String documentType,
		String statusWord,
		// gold, forest or clay: which colour the status pill is drawn in (the dashboard's chips: unpaid and partly paid are gold).
		String statusTone,
		boolean isVoid,
		List<Line> lines,
		String subtotal,
		// The delivery fee as a row of its own in the totals, as in the design; null when there is none.
		String delivery,
		// "− Rs. 750"; null when there is no discount.
		String discount,
		String total,
		List<PaymentRow> payments,
		String balanceText,
		String paymentMethod,
		// Name, account name, account number and the reference to use; null unless it is a bank transfer and the account is confirmed.
		List<String> bankLines,
		String voidReason,
		String terms,
		String footerLine) {

	record Line(String description, String quantity, String unitPrice, String lineTotal) {
	}

	// "Amount paid — 08 Nov, cash" and its amount.
	record PaymentRow(String label, String amount) {
	}

}
