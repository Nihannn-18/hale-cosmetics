package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

import lk.halecosmetics.backend.TestHttp.Reply;

// Asking for a consultation is limited to a few a hour per address, and looking a booking up to a few a minute: the
// phone is what protects a booking, so guessing it must be slowed. Both limits are set low here so the test can reach them.
// The lookup limit is the same one the order lookup has, because both are the same kind of guess.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = { "hale.rate-limit.booking-per-hour=3",
		"hale.rate-limit.lookup-per-minute=3", "hale.rate-limit.login-per-minute=100" })
class BookingRateLimitTests extends BookingTestBase {

	@Test
	void theFourthRequestInAnHourIsRefusedWithHowLongToWait() throws Exception {
		for (int i = 0; i < 3; i++) {
			assertThat(request(consultationBody(uniqueEmail())).status()).isEqualTo(201);
		}

		Reply refused = request(consultationBody(uniqueEmail()));

		assertThat(refused.status()).isEqualTo(429);
		assertThat(body(refused).get("code").asString()).isEqualTo("RATE_LIMITED");
		assertThat(refused.headers().firstValue("Retry-After")).isPresent();
		assertThat(Long.parseLong(refused.headers().firstValue("Retry-After").get())).isPositive();
	}

	@Test
	void treatmentRequestsShareTheBookingAllowanceEvenWhenTheyAreRefused() throws Exception {
		for (int i = 0; i < 2; i++) {
			assertThat(request(consultationBody(uniqueEmail())).status()).isEqualTo(201);
		}
		// A guest's treatment request is refused with 401, and it still uses up an attempt.
		assertThat(http.postWithCsrf("/api/v1/appointments/treatment", "{}").status()).isEqualTo(401);

		Reply refused = request(consultationBody(uniqueEmail()));

		assertThat(refused.status()).isEqualTo(429);
		assertThat(http.postWithCsrf("/api/v1/appointments/treatment", "{}").status()).isEqualTo(429);
	}

	@Test
	void everyAttemptCountsEvenOneThatIsRefusedForItsContent() throws Exception {
		for (int i = 0; i < 3; i++) {
			var bad = consultationBody(uniqueEmail());
			bad.remove("requestedStart");
			assertThat(request(bad).status()).isEqualTo(400);
		}

		assertThat(request(consultationBody(uniqueEmail())).status()).isEqualTo(429);
	}

	@Test
	void theBookingLimitIsCountedOnItsOwn() throws Exception {
		for (int i = 0; i < 3; i++) {
			request(consultationBody(uniqueEmail()));
		}

		// Asking too often for consultations does not stop anyone looking an order up or a booking up.
		assertThat(http.get("/api/v1/orders/ORD-000001?phone=0771234567").status()).isEqualTo(404);
		assertThat(lookup("BKG-000001", "0771234567").status()).isEqualTo(404);
	}

	@Test
	void theFourthLookupInAMinuteIsRefusedAndOrderLookupsShareTheSameAllowance() throws Exception {
		for (int i = 0; i < 3; i++) {
			assertThat(lookup("BKG-000001", "0771234567").status()).isEqualTo(404);
		}

		Reply refused = lookup("BKG-000001", "0771234567");

		assertThat(refused.status()).isEqualTo(429);
		assertThat(refused.headers().firstValue("Retry-After")).isPresent();
		assertThat(http.get("/api/v1/orders/ORD-000001?phone=0771234567").status()).isEqualTo(429);
	}

}
