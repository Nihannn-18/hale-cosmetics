package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;

// Everything under /api/v1/admin/** is the owner's: no login is 401 and a customer is 403.
class BillingAccessTests extends AdminBillingTestBase {

	@Test
	void withoutALoginTheAnswerIs401AndACustomerIs403() throws Exception {
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		long invoice = invoiceFor(anOrder("CONFIRMED"));

		for (String path : List.of(INVOICES, INVOICES + "?status=UNPAID", INVOICES + "/" + invoice)) {
			assertThat(http.get(path).status()).as(path + " guest").isEqualTo(401);
			assertThat(http.get(path, customer.headers()).status()).as(path + " customer").isEqualTo(403);
		}
		String create = json.writeValueAsString(Map.of("orderId", 1));
		assertThat(http.postWithCsrf(INVOICES, create).status()).as("create, guest").isEqualTo(401);
		assertThat(http.post(INVOICES, create, customer.headers()).status()).as("create, customer").isEqualTo(403);
	}

	@Test
	void paymentsAndVoidAreTheOwnersToo() throws Exception {
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		String payment = json.writeValueAsString(Map.of("method", "CASH", "amount", "100.00"));
		String voiding = json.writeValueAsString(Map.of("reason", "Wrong customer"));

		assertThat(http.postWithCsrf(paymentsOf(invoice), payment).status()).as("payment, guest").isEqualTo(401);
		assertThat(http.post(paymentsOf(invoice), payment, customer.headers()).status()).as("payment, customer").isEqualTo(403);
		assertThat(http.patch(INVOICES + "/" + invoice + "/void", voiding, customer.headers()).status()).as("void, customer").isEqualTo(403);
		assertThat(http.patch(INVOICES + "/" + invoice + "/void", voiding).status()).as("void, guest").isIn(401, 403);
		assertThat(paymentCount(invoice)).isZero();
		assertThat(statusOf(invoice)).isEqualTo("UNPAID");
	}

	@Test
	void aCustomerCannotCreateAnInvoiceForTheirOwnOrder() throws Exception {
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		long order = anOrder("CONFIRMED");

		assertThat(http.post(INVOICES, json.writeValueAsString(Map.of("orderId", order)), customer.headers()).status()).isEqualTo(403);
		assertThat(invoiceCount()).isZero();
	}
}
