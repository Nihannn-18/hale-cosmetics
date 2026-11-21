package lk.halecosmetics.backend.billing;

// What an invoice was made from: an ORDER or an APPOINTMENT, with its id (for a link to it) and its reference number.
public record InvoiceSource(String type, Long id, String refNo) {

	static InvoiceSource of(Invoice invoice) {
		if (invoice.getOrder() != null) {
			return new InvoiceSource("ORDER", invoice.getOrder().getId(), invoice.getOrder().getOrderNo());
		}
		return new InvoiceSource("APPOINTMENT", invoice.getAppointment().getId(), invoice.getAppointment().getRefNo());
	}

}
