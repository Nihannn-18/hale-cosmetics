package lk.halecosmetics.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtEncoder;

import lk.halecosmetics.backend.PostgresContainer;
import lk.halecosmetics.backend.TestHttp;
import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

// Everything here goes over real HTTP: a real server answers 401, 403 and CSRF failures differently from
// MockMvc (a real server dispatches errors to /error), so the answers are checked where a browser sees them.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ImportTestcontainers(PostgresContainer.class)
class LoginTests {

	private static final String PASSWORD = "correct-horse-battery";

	@LocalServerPort
	private int port;

	@Autowired
	private UserRepository users;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Autowired
	private JwtEncoder jwtEncoder;

	@Autowired
	private AuthProperties properties;

	@Autowired
	private ObjectMapper json;

	private TestHttp http;

	@BeforeEach
	void client() {
		http = new TestHttp(port);
	}

	private User createUser(Role role, boolean enabled) {
		String email = role.name().toLowerCase() + "-" + UUID.randomUUID() + "@example.test";
		User user = new User(email, passwordEncoder.encode(PASSWORD), role);
		user.setEnabled(enabled);
		return users.save(user);
	}

	private Reply loginWithCsrf(String email, String password) throws Exception {
		String token = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");
		String body = json.writeValueAsString(Map.of("email", email, "password", password));
		return http.post("/api/v1/auth/login", body, "Cookie", TestHttp.cookieHeader(token, null), "X-XSRF-TOKEN",
				token);
	}

	private String sessionCookieFor(User user) throws Exception {
		Reply reply = loginWithCsrf(user.getEmail(), PASSWORD);
		assertThat(reply.status()).isEqualTo(200);
		return reply.cookieValue("hale_session");
	}

	// A correctly signed token that ran out ten minutes ago (past the library's one-minute clock allowance).
	private String expiredTokenFor(User user) {
		Instant now = Instant.now();
		JwtClaimsSet claims = JwtClaimsSet.builder().subject(String.valueOf(user.getId()))
				.claim("role", user.getRole().name()).issuedAt(now.minus(Duration.ofHours(1)))
				.expiresAt(now.minus(Duration.ofMinutes(10))).build();
		return jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims))
				.getTokenValue();
	}

	private Reply getWithSession(String path, String sessionToken) throws Exception {
		return http.get(path, "Cookie", "hale_session=" + sessionToken);
	}

	private JsonNode body(Reply reply) throws Exception {
		return json.readTree(reply.body());
	}

	// ---- the decided settings ----

	@Test
	void theDecidedSettingsAreTheDefaults() {
		assertThat(properties.ownerSessionLifetime()).isEqualTo(Duration.ofHours(2));
		assertThat(properties.customerSessionLifetime()).isEqualTo(Duration.ofDays(7));
		assertThat(properties.cookieSecure()).isTrue();
		assertThat(properties.siteOrigin()).isEqualTo("http://localhost:3000");
	}

	// ---- login ----

	@Test
	void loginSetsAnHttpOnlySecureSameSiteStrictCookieAndReturnsTheSession() throws Exception {
		User customer = createUser(Role.CUSTOMER, true);

		Reply reply = loginWithCsrf(customer.getEmail(), PASSWORD);

		assertThat(reply.status()).isEqualTo(200);
		String cookie = reply.setCookie("hale_session");
		assertThat(cookie).contains("HttpOnly").contains("Secure").contains("SameSite=Strict").contains("Path=/");
		JsonNode session = body(reply);
		assertThat(session.get("userId").asLong()).isEqualTo(customer.getId());
		assertThat(session.get("role").asString()).isEqualTo("CUSTOMER");
		assertThat(session.get("email").asString()).isEqualTo(customer.getEmail());
		assertThat(session.has("customerId")).isTrue();
	}

	@Test
	void theSessionBodyNeverContainsThePasswordOrItsHash() throws Exception {
		User customer = createUser(Role.CUSTOMER, true);

		Reply reply = loginWithCsrf(customer.getEmail(), PASSWORD);

		assertThat(reply.body()).doesNotContain(PASSWORD).doesNotContain(customer.getPasswordHash())
				.doesNotContainIgnoringCase("password").doesNotContainIgnoringCase("hash");
	}

	@Test
	void anOwnerSessionLastsTwoHoursAndACustomerSessionSevenDays() throws Exception {
		User owner = createUser(Role.OWNER, true);
		User customer = createUser(Role.CUSTOMER, true);

		assertThat(loginWithCsrf(owner.getEmail(), PASSWORD).setCookie("hale_session")).contains("Max-Age=7200");
		assertThat(loginWithCsrf(customer.getEmail(), PASSWORD).setCookie("hale_session")).contains("Max-Age=604800");
	}

	@Test
	void theEmailIsMatchedIgnoringCaseAndSurroundingSpaces() throws Exception {
		User customer = createUser(Role.CUSTOMER, true);

		Reply reply = loginWithCsrf("  " + customer.getEmail().toUpperCase() + " ", PASSWORD);

		assertThat(reply.status()).isEqualTo(200);
	}

	@Test
	void aWrongPasswordAnUnknownEmailAndADisabledAccountAllGetTheSameAnswer() throws Exception {
		User customer = createUser(Role.CUSTOMER, true);
		User disabled = createUser(Role.CUSTOMER, false);

		Reply wrongPassword = loginWithCsrf(customer.getEmail(), "not-the-password");
		Reply unknownEmail = loginWithCsrf("nobody-" + UUID.randomUUID() + "@example.test", PASSWORD);
		Reply disabledAccount = loginWithCsrf(disabled.getEmail(), PASSWORD);

		for (Reply reply : new Reply[] { wrongPassword, unknownEmail, disabledAccount }) {
			assertThat(reply.status()).isEqualTo(401);
			assertThat(reply.setCookie("hale_session")).isNull();
			assertThat(body(reply).get("code").asString()).isEqualTo("UNAUTHENTICATED");
		}
		assertThat(unknownEmail.body()).isEqualTo(wrongPassword.body());
		assertThat(disabledAccount.body()).isEqualTo(wrongPassword.body());
		assertThat(wrongPassword.body()).containsIgnoringCase("email or password is incorrect");
	}

	@Test
	void aBlankEmailOrPasswordIsRejectedWithTheStandardErrorShape() throws Exception {
		Reply reply = loginWithCsrf(" ", "");

		assertThat(reply.status()).isEqualTo(400);
		JsonNode error = body(reply);
		assertThat(error.get("code").asString()).isEqualTo("VALIDATION_FAILED");
		assertThat(error.get("fieldErrors").toString()).contains("email").contains("password");
	}

	@Test
	void brokenJsonIsRejectedWithTheStandardErrorShape() throws Exception {
		String token = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");

		Reply reply = http.post("/api/v1/auth/login", "{not json", "Cookie", TestHttp.cookieHeader(token, null),
				"X-XSRF-TOKEN", token);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
	}

	// ---- who am I ----

	@Test
	void meReturnsTheLoggedInUser() throws Exception {
		User owner = createUser(Role.OWNER, true);
		String session = sessionCookieFor(owner);

		Reply reply = getWithSession("/api/v1/auth/me", session);

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply).get("userId").asLong()).isEqualTo(owner.getId());
		assertThat(body(reply).get("role").asString()).isEqualTo("OWNER");
	}

	@Test
	void meWithoutALoginIs401WithTheStandardErrorShape() throws Exception {
		Reply reply = http.get("/api/v1/auth/me");

		assertThat(reply.status()).isEqualTo(401);
		assertThat(body(reply).get("code").asString()).isEqualTo("UNAUTHENTICATED");
	}

	@Test
	void anExpiredSessionIs401() throws Exception {
		User customer = createUser(Role.CUSTOMER, true);
		String expired = expiredTokenFor(customer);

		assertThat(getWithSession("/api/v1/auth/me", expired).status()).isEqualTo(401);
	}

	@Test
	void aSessionWithATamperedSignatureIs401() throws Exception {
		User customer = createUser(Role.CUSTOMER, true);
		String token = sessionCookieFor(customer);
		String tampered = token.substring(0, token.length() - 2) + (token.endsWith("AA") ? "BB" : "AA");

		assertThat(getWithSession("/api/v1/auth/me", tampered).status()).isEqualTo(401);
	}

	@Test
	void aBadSessionCookieDoesNotBreakThePublicPages() throws Exception {
		assertThat(getWithSession("/api/v1/categories", "garbage.not.a-token").status()).isEqualTo(200);
		User customer = createUser(Role.CUSTOMER, true);
		String expired = expiredTokenFor(customer);
		assertThat(getWithSession("/api/v1/products", expired).status()).isEqualTo(200);
	}

	@Test
	void aSessionStopsWorkingWhenTheAccountIsDisabled() throws Exception {
		User customer = createUser(Role.CUSTOMER, true);
		String session = sessionCookieFor(customer);
		customer.setEnabled(false);
		users.save(customer);

		assertThat(getWithSession("/api/v1/auth/me", session).status()).isEqualTo(401);
	}

	// ---- logout ----

	@Test
	void logoutClearsTheCookie() throws Exception {
		User customer = createUser(Role.CUSTOMER, true);
		String session = sessionCookieFor(customer);
		String csrf = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");

		Reply reply = http.post("/api/v1/auth/logout", "", "Cookie", TestHttp.cookieHeader(csrf, session),
				"X-XSRF-TOKEN", csrf);

		assertThat(reply.status()).isEqualTo(204);
		assertThat(reply.setCookie("hale_session")).contains("Max-Age=0").contains("HttpOnly");
	}

	// ---- roles ----

	@Test
	void adminEndpointsAreForTheOwnerOnly() throws Exception {
		String owner = sessionCookieFor(createUser(Role.OWNER, true));
		String customer = sessionCookieFor(createUser(Role.CUSTOMER, true));

		assertThat(getWithSession("/api/v1/admin/ping", owner).status()).isEqualTo(200);
		Reply forbidden = getWithSession("/api/v1/admin/ping", customer);
		assertThat(forbidden.status()).isEqualTo(403);
		assertThat(body(forbidden).get("code").asString()).isEqualTo("FORBIDDEN");
		assertThat(forbidden.headers().firstValue("Content-Type")).hasValue("application/json");
		Reply loggedOut = http.get("/api/v1/admin/ping");
		assertThat(loggedOut.status()).isEqualTo(401);
		assertThat(body(loggedOut).get("code").asString()).isEqualTo("UNAUTHENTICATED");
	}

	@Test
	void customerEndpointsAreForCustomersOnly() throws Exception {
		String owner = sessionCookieFor(createUser(Role.OWNER, true));
		String customer = sessionCookieFor(createUser(Role.CUSTOMER, true));

		assertThat(getWithSession("/api/v1/me/ping", customer).status()).isEqualTo(200);
		assertThat(getWithSession("/api/v1/me/ping", owner).status()).isEqualTo(403);
		assertThat(http.get("/api/v1/me/ping").status()).isEqualTo(401);
	}

	// ---- CSRF ----

	@Test
	void anyRequestSetsTheCsrfCookieAndScriptsCanReadIt() throws Exception {
		Reply reply = http.get("/api/v1/categories");

		String cookie = reply.setCookie("XSRF-TOKEN");
		assertThat(cookie).isNotNull().contains("Secure").contains("SameSite=Strict").doesNotContain("HttpOnly");
	}

	@Test
	void aPostWithoutACsrfTokenIs403Json() throws Exception {
		Reply reply = http.post("/api/v1/auth/login", "{\"email\":\"a@b.test\",\"password\":\"x\"}");

		assertThat(reply.status()).isEqualTo(403);
		assertThat(body(reply).get("code").asString()).isEqualTo("FORBIDDEN");
		assertThat(reply.headers().firstValue("Content-Type")).hasValue("application/json");
	}

	@Test
	void aPostWithAWrongCsrfTokenIs403() throws Exception {
		String token = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");

		Reply reply = http.post("/api/v1/auth/login", "{\"email\":\"a@b.test\",\"password\":\"x\"}", "Cookie",
				TestHttp.cookieHeader(token, null), "X-XSRF-TOKEN", "not-the-token");

		assertThat(reply.status()).isEqualTo(403);
	}

	// ---- CORS ----

	@Test
	void corsAllowsTheSiteOriginWithCredentials() throws Exception {
		Reply reply = http.options("/api/v1/auth/login", "Origin", "http://localhost:3000",
				"Access-Control-Request-Method", "POST", "Access-Control-Request-Headers", "content-type,x-xsrf-token");

		assertThat(reply.status()).isEqualTo(200);
		assertThat(reply.headers().firstValue("Access-Control-Allow-Origin")).hasValue("http://localhost:3000");
		assertThat(reply.headers().firstValue("Access-Control-Allow-Credentials")).hasValue("true");
	}

	@Test
	void corsRefusesAnyOtherOrigin() throws Exception {
		Reply reply = http.options("/api/v1/auth/login", "Origin", "https://evil.example",
				"Access-Control-Request-Method", "POST");

		assertThat(reply.status()).isEqualTo(403);
		assertThat(reply.headers().firstValue("Access-Control-Allow-Origin")).isEmpty();
	}

}
