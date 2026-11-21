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

// When the API is not behind a proxy (local development) a visitor can write anything in X-Forwarded-For, so it is ignored:
// otherwise inventing a new address on every attempt would reset the rate limit. The setting is given explicitly (none) so a
// developer's own .env cannot change what this checks.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = { "hale.rate-limit.login-per-minute=2", "FORWARD_HEADERS_STRATEGY=none" })
@ImportTestcontainers(PostgresContainer.class)
class ForwardedHeadersOffByDefaultTests {

	private static final String BAD_LOGIN = "{\"email\":\"nobody@example.test\",\"password\":\"not-the-password\"}";

	@LocalServerPort
	private int port;

	@Autowired
	private RateLimiter limiter;

	private TestHttp http;

	@BeforeEach
	void freshAllowance() {
		limiter.clear();
		http = new TestHttp(port);
	}

	@Test
	void aMadeUpForwardedAddressDoesNotGiveANewAllowance() throws Exception {
		assertThat(http.post("/api/v1/auth/login", BAD_LOGIN, "X-Forwarded-For", "203.0.113.1").status()).isEqualTo(403);
		assertThat(http.post("/api/v1/auth/login", BAD_LOGIN, "X-Forwarded-For", "203.0.113.2").status()).isEqualTo(403);
		assertThat(http.post("/api/v1/auth/login", BAD_LOGIN, "X-Forwarded-For", "203.0.113.3").status()).isEqualTo(429);
	}

}
