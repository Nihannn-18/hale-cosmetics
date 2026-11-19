package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

// An invoice is a document: it is never edited or deleted through the API (rule R4 keeps the money apart from it, and a wrong
// one is voided and replaced). Only creating, listing and reading exist here; payments and void come with the next pull request.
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
	void thereIsNoEndpointThatSetsAStatusOrRecordsAPaymentYet() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));

		assertThat(http.post(INVOICES + "/" + invoice + "/payments", json.writeValueAsString(Map.of("amount", "10.00")), owner.headers()).status())
				.isIn(404, 405);
		assertThat(ownerGet(INVOICES + "/" + invoice + "/payments").status()).isIn(404, 405);
		assertThat(jdbc.queryForObject("SELECT status FROM invoices WHERE id = ?", String.class, invoice)).isEqualTo("UNPAID");
	}
}
