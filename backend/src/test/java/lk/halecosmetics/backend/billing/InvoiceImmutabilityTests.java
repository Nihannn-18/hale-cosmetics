package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

// An invoice is a document: it is never edited or deleted through the API (rule R4 keeps the money apart from it, and a wrong
// one is voided and replaced). A payment is only ever added: it cannot be listed on its own, edited or deleted, and nothing but a
// recorded payment or a void sets a status.
class InvoiceImmutabilityTests extends AdminBillingTestBase {

	@Test
	void thereIsNoWayToEditOrDeleteAnInvoice() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		String path = INVOICES + "/" + invoice;
		String before = jdbc.queryForObject("SELECT total::text FROM invoices WHERE id = ?", String.class, invoice);

		assertThat(http.put(path, json.writeValueAsString(Map.of("total", "1.00")), owner.headers()).status()).isIn(404, 405);
		assertThat(http.patch(path, json.writeValueAsString(Map.of("total", "1.00", "status", "PAID")), owner.headers()).status()).isIn(404, 405);
		assertThat(http.delete(path, owner.headers()).status()).isIn(404, 405);

		assertThat(jdbc.queryForObject("SELECT total::text FROM invoices WHERE id = ?", String.class, invoice)).isEqualTo(before);
		assertThat(invoiceCount()).isEqualTo(1);
	}

	@Test
	void aPaymentCanOnlyBeAddedNeverListedEditedOrDeletedOnItsOwn() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		pay(invoice, "CASH", "100.00");
		long payment = jdbc.queryForObject("SELECT id FROM payments WHERE invoice_id = ?", Long.class, invoice);

		assertThat(ownerGet(INVOICES + "/" + invoice + "/payments").status()).isIn(404, 405);
		for (String path : new String[] { INVOICES + "/" + invoice + "/payments/" + payment, "/api/v1/admin/payments/" + payment }) {
			assertThat(http.put(path, json.writeValueAsString(Map.of("amount", "1.00")), owner.headers()).status()).as("PUT " + path).isIn(404, 405);
			assertThat(http.patch(path, json.writeValueAsString(Map.of("amount", "1.00")), owner.headers()).status()).as("PATCH " + path).isIn(404, 405);
			assertThat(http.delete(path, owner.headers()).status()).as("DELETE " + path).isIn(404, 405);
		}
		assertThat(jdbc.queryForObject("SELECT amount::text FROM payments WHERE id = ?", String.class, payment)).isEqualTo("100.00");
		assertThat(paymentCount(invoice)).isEqualTo(1);
	}

	@Test
	void nothingSetsAStatusExceptARecordedPaymentOrAVoid() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));

		for (String path : new String[] { "/status", "/paid", "/settle", "/pay" }) {
			assertThat(http.post(INVOICES + "/" + invoice + path, json.writeValueAsString(Map.of("status", "PAID")), owner.headers()).status())
					.as("POST " + path).isIn(404, 405);
			assertThat(http.patch(INVOICES + "/" + invoice + path, json.writeValueAsString(Map.of("status", "PAID")), owner.headers()).status())
					.as("PATCH " + path).isIn(404, 405);
		}
		assertThat(statusOf(invoice)).isEqualTo("UNPAID");
	}
}
