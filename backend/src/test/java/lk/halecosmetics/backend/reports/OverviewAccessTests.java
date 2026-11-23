package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;

// The overview's figures are the owner's: no login is 401 and a customer is 403, on every one of them. They only read.
class OverviewAccessTests extends OverviewTestBase {

	@Test
	void aGuestIs401AndACustomerIs403OnEveryEndpointAndTheOwnerIsLetIn() throws Exception {
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		for (String path : PATHS) {
			assertThat(http.get(OVERVIEW + path).status()).as("guest " + path).isEqualTo(401);
			assertThat(http.get(OVERVIEW + path, customer.headers()).status()).as("customer " + path).isEqualTo(403);
			assertThat(ownerGet(OVERVIEW + path).status()).as("owner " + path).isEqualTo(200);
		}
	}

	@Test
	void nothingCanBeChangedThroughThem() throws Exception {
		for (String path : PATHS) {
			assertThat(http.post(OVERVIEW + path, "{}", owner.headers()).status()).as("post " + path).isIn(404, 405);
			assertThat(http.put(OVERVIEW + path, "{}", owner.headers()).status()).as("put " + path).isIn(404, 405);
			assertThat(http.delete(OVERVIEW + path, owner.headers()).status()).as("delete " + path).isIn(404, 405);
		}
	}

}
