package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;

// The dashboard summary is the owner's: no login is 401 and a customer is 403. It only reads.
class SummaryAccessTests extends SummaryTestBase {

	@Test
	void aGuestIs401AndACustomerIs403() throws Exception {
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		assertThat(http.get(SUMMARY).status()).isEqualTo(401);
		assertThat(http.get(SUMMARY, customer.headers()).status()).isEqualTo(403);
		assertThat(ownerGet(SUMMARY).status()).isEqualTo(200);
	}

	@Test
	void nothingCanBeChangedThroughIt() throws Exception {
		assertThat(http.post(SUMMARY, "{}", owner.headers()).status()).isIn(404, 405);
		assertThat(http.put(SUMMARY, "{}", owner.headers()).status()).isIn(404, 405);
		assertThat(http.delete(SUMMARY, owner.headers()).status()).isIn(404, 405);
	}

}
