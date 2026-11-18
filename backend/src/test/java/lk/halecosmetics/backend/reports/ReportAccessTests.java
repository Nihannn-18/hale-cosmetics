package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;

// The reports are the owner's: no login is 401 and a customer is 403.
class ReportAccessTests extends ReportTestBase {

	@Test
	void withoutALoginTheAnswerIs401AndACustomerIs403() throws Exception {
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		for (String path : List.of(REPORT, REPORT + "?month=2025-03", COMPARE + "?from=2025-01&to=2025-03")) {
			assertThat(http.get(path).status()).as(path + " guest").isEqualTo(401);
			assertThat(http.get(path, customer.headers()).status()).as(path + " customer").isEqualTo(403);
		}
	}
}
