package lk.halecosmetics.backend.customers;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;

// The customer directory holds every customer's name, phone, email, address and history, so it is the owner's alone: a guest is
// told to sign in (401) and a customer is refused (403), for the list and for one customer.
class CustomerAccessTests extends CustomerTestBase {

	@Test
	void aGuestIs401() throws Exception {
		long customer = person("Zz Test Access Guest");

		assertThat(http.get(CUSTOMERS).status()).isEqualTo(401);
		assertThat(http.get(CUSTOMERS + "/" + customer).status()).isEqualTo(401);
	}

	@Test
	void aCustomerIs403() throws Exception {
		long customer = person("Zz Test Access Customer");
		Session login = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		assertThat(http.get(CUSTOMERS, login.headers()).status()).isEqualTo(403);
		assertThat(http.get(CUSTOMERS + "/" + customer, login.headers()).status()).isEqualTo(403);
	}

	@Test
	void theOwnerIsLetIn() throws Exception {
		long customer = person("Zz Test Access Owner");

		assertThat(ownerGet(CUSTOMERS).status()).isEqualTo(200);
		assertThat(ownerGet(CUSTOMERS + "/" + customer).status()).isEqualTo(200);
	}

	@Test
	void nothingCanBeChangedThroughTheDirectory() throws Exception {
		long customer = person("Zz Test Access Readonly");

		assertThat(http.post(CUSTOMERS, "{}", owner.headers()).status()).isIn(404, 405);
		assertThat(http.delete(CUSTOMERS + "/" + customer, owner.headers()).status()).isIn(404, 405);
		assertThat(http.put(CUSTOMERS + "/" + customer, "{}", owner.headers()).status()).isIn(404, 405);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM customers WHERE id = ?", Integer.class, customer)).isEqualTo(1);
	}

}
