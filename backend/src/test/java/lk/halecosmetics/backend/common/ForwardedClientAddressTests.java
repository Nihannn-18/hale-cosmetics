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

// Behind the production proxy (Caddy) every request reaches the API from the proxy's own address, so without help all visitors
// would share one rate limit allowance and a handful of attempts would lock everyone out. With FORWARD_HEADERS_STRATEGY=native
// (which the production Docker Compose sets) the API takes the visitor's address from the X-Forwarded-For header that the proxy
// adds, but only when the request really comes from a trusted proxy (a private address, which is where Caddy is on the Docker
// network). Over real HTTP, with 2 login attempts allowed a minute. An attempt without a CSRF token counts too.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
		properties = { "hale.rate-limit.login-per-minute=2", "FORWARD_HEADERS_STRATEGY=native" })
@ImportTestcontainers(PostgresContainer.class)
class ForwardedClientAddressTests {

	private static final String BAD_LOGIN = "{\"email\":\"nobody@example.test\",\"password\":\"not-the-password\"}";
	private static final String FORWARDED = "X-Forwarded-For";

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

	private int attemptAs(String forwardedFor) throws Exception {
		return http.post("/api/v1/auth/login", BAD_LOGIN, FORWARDED, forwardedFor).status();
	}

	@Test
	void eachVisitorBehindTheProxyHasTheirOwnAllowance() throws Exception {
		assertThat(attemptAs("203.0.113.5")).isEqualTo(403);
		assertThat(attemptAs("203.0.113.5")).isEqualTo(403);
		assertThat(attemptAs("203.0.113.5")).as("the third attempt of the first visitor").isEqualTo(429);

		assertThat(attemptAs("203.0.113.9")).as("a different visitor is not locked out by the first").isEqualTo(403);
	}

	@Test
	void theVisitorIsTheAddressTheProxyAddedNotTheProxysOwnAddress() throws Exception {
		// A proxy chain: the visitor, then another proxy of ours. The visitor is the address in front of the trusted proxy.
		assertThat(attemptAs("203.0.113.5, 10.1.2.3")).isEqualTo(403);
		assertThat(attemptAs("203.0.113.5, 10.9.9.9")).isEqualTo(403);
		assertThat(attemptAs("203.0.113.5")).as("the same visitor however the chain looks").isEqualTo(429);
	}

	@Test
	void aVisitorWhoMakesUpAnAddressInFrontOfTheRealOneStillCountsAsTheRealOne() throws Exception {
		// The proxy appends the address it saw, so what a visitor writes comes first and the proxy's entry last. The last
		// address that is not a trusted proxy is the visitor's own: inventing another in front of it changes nothing.
		assertThat(attemptAs("198.51.100.1, 203.0.113.5")).isEqualTo(403);
		assertThat(attemptAs("198.51.100.2, 203.0.113.5")).isEqualTo(403);
		assertThat(attemptAs("198.51.100.3, 203.0.113.5")).as("a new made-up address does not give a new allowance").isEqualTo(429);
	}

	@Test
	void withoutTheHeaderTheCallerIsTheDirectAddress() throws Exception {
		assertThat(http.post("/api/v1/auth/login", BAD_LOGIN).status()).isEqualTo(403);
		assertThat(http.post("/api/v1/auth/login", BAD_LOGIN).status()).isEqualTo(403);
		assertThat(http.post("/api/v1/auth/login", BAD_LOGIN).status()).isEqualTo(429);
	}

}
