package lk.halecosmetics.backend.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;

import lk.halecosmetics.backend.PostgresContainer;
import lk.halecosmetics.backend.TestHttp;
import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.ObjectMapper;

// Over real HTTP, with small limits (3 logins a minute, 2 registrations an hour, 4 orders an hour, 5 order lookups a minute, 6 quotes a minute) set just for this class.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = { "hale.rate-limit.login-per-minute=3", "hale.rate-limit.register-per-hour=2",
				"hale.rate-limit.order-per-hour=4", "hale.rate-limit.lookup-per-minute=5", "hale.rate-limit.quote-per-minute=6" })
@ImportTestcontainers(PostgresContainer.class)
class RateLimitTests {

	private static final String BAD_LOGIN = "{\"email\":\"nobody@example.test\",\"password\":\"not-the-password\"}";
	private static final String BAD_REGISTRATION = "{\"fullName\":\"\",\"email\":\"x\",\"phone\":\"x\",\"password\":\"x\"}";

	@LocalServerPort
	private int port;

	@Autowired
	private RateLimiter limiter;

	@Autowired
	private ObjectMapper json;

	private TestHttp http;

	@BeforeEach
	void freshAllowance() {
		limiter.clear();
		http = new TestHttp(port);
	}

	@Test
	void theFourthLoginAttemptInAMinuteIs429WithRetryAfter() throws Exception {
		for (int i = 0; i < 3; i++) {
			assertThat(http.postWithCsrf("/api/v1/auth/login", BAD_LOGIN).status()).isEqualTo(401);
		}

		Reply refused = http.postWithCsrf("/api/v1/auth/login", BAD_LOGIN);

		assertThat(refused.status()).isEqualTo(429);
		assertThat(json.readTree(refused.body()).get("code").asString()).isEqualTo("RATE_LIMITED");
		assertThat(json.readTree(refused.body()).get("fieldErrors").isArray()).isTrue();
		assertThat(refused.headers().firstValue("Retry-After")).isPresent();
		assertThat(Long.parseLong(refused.headers().firstValue("Retry-After").orElseThrow())).isBetween(1L, 60L);
		assertThat(refused.headers().firstValue("Content-Type")).hasValue("application/json");
	}

	@Test
	void theLimitCountsEveryAttemptEvenOneWithoutACsrfToken() throws Exception {
		for (int i = 0; i < 3; i++) {
			assertThat(http.post("/api/v1/auth/login", BAD_LOGIN).status()).isEqualTo(403);
		}

		assertThat(http.post("/api/v1/auth/login", BAD_LOGIN).status()).isEqualTo(429);
	}

	@Test
	void registrationHasItsOwnLimit() throws Exception {
		for (int i = 0; i < 3; i++) {
			http.postWithCsrf("/api/v1/auth/login", BAD_LOGIN);
		}
		assertThat(http.postWithCsrf("/api/v1/auth/login", BAD_LOGIN).status()).isEqualTo(429);

		assertThat(http.postWithCsrf("/api/v1/auth/register", BAD_REGISTRATION).status()).isEqualTo(400);
		assertThat(http.postWithCsrf("/api/v1/auth/register", BAD_REGISTRATION).status()).isEqualTo(400);
		assertThat(http.postWithCsrf("/api/v1/auth/register", BAD_REGISTRATION).status()).isEqualTo(429);
	}

	@Test
	void ordersHaveTheirOwnLimitAndTheFifthAttemptInAnHourIs429() throws Exception {
		// An empty order is refused with 400, but every attempt still counts.
		for (int i = 0; i < 4; i++) {
			assertThat(http.postWithCsrf("/api/v1/orders", "{}").status()).isEqualTo(400);
		}

		Reply refused = http.postWithCsrf("/api/v1/orders", "{}");

		assertThat(refused.status()).isEqualTo(429);
		assertThat(json.readTree(refused.body()).get("code").asString()).isEqualTo("RATE_LIMITED");
		assertThat(Long.parseLong(refused.headers().firstValue("Retry-After").orElseThrow())).isBetween(1L, 3600L);
		// Login and registration were not used up by the orders.
		assertThat(http.postWithCsrf("/api/v1/auth/login", BAD_LOGIN).status()).isEqualTo(401);
	}

	@Test
	void guestOrderLookupsHaveTheirOwnLimitAndTheSixthAttemptInAMinuteIs429() throws Exception {
		// Every lookup counts, found or not, so guessing phone numbers for an order reference is slowed right down.
		for (int i = 0; i < 5; i++) {
			assertThat(http.get("/api/v1/orders/ORD-999999?phone=0771234567").status()).isEqualTo(404);
		}

		Reply refused = http.get("/api/v1/orders/ORD-999999?phone=0771234567");

		assertThat(refused.status()).isEqualTo(429);
		assertThat(json.readTree(refused.body()).get("code").asString()).isEqualTo("RATE_LIMITED");
		assertThat(Long.parseLong(refused.headers().firstValue("Retry-After").orElseThrow())).isBetween(1L, 60L);
		// Placing an order and logging in were not used up by the lookups.
		assertThat(http.postWithCsrf("/api/v1/orders", "{}").status()).isEqualTo(400);
		assertThat(http.postWithCsrf("/api/v1/auth/login", BAD_LOGIN).status()).isEqualTo(401);
	}

	@Test
	void quotesHaveTheirOwnLimitAndTheSeventhAttemptInAMinuteIs429() throws Exception {
		// An empty cart is refused with 400, but every attempt still counts.
		for (int i = 0; i < 6; i++) {
			assertThat(http.postWithCsrf("/api/v1/orders/quote", "{}").status()).isEqualTo(400);
		}

		Reply refused = http.postWithCsrf("/api/v1/orders/quote", "{}");

		assertThat(refused.status()).isEqualTo(429);
		assertThat(json.readTree(refused.body()).get("code").asString()).isEqualTo("RATE_LIMITED");
		assertThat(Long.parseLong(refused.headers().firstValue("Retry-After").orElseThrow())).isBetween(1L, 60L);
		// Placing an order and looking one up were not used up by the quotes.
		assertThat(http.postWithCsrf("/api/v1/orders", "{}").status()).isEqualTo(400);
		assertThat(http.get("/api/v1/orders/ORD-999999?phone=0771234567").status()).isEqualTo(404);
	}

	@Test
	void theShopAndEverythingElseIsNeverLimited() throws Exception {
		for (int i = 0; i < 3; i++) {
			http.postWithCsrf("/api/v1/auth/login", BAD_LOGIN);
		}
		assertThat(http.postWithCsrf("/api/v1/auth/login", BAD_LOGIN).status()).isEqualTo(429);

		for (int i = 0; i < 10; i++) {
			assertThat(http.get("/api/v1/products").status()).isEqualTo(200);
		}
		assertThat(http.get("/api/v1/auth/me").status()).isEqualTo(401);
	}

}
