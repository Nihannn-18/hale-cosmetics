package lk.halecosmetics.backend.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpRequest.BodyPublishers;
import java.net.http.HttpResponse;
import java.util.function.UnaryOperator;
import java.util.stream.Stream;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;

import lk.halecosmetics.backend.PostgresContainer;
import lk.halecosmetics.backend.TestHttp;
import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import lk.halecosmetics.backend.auth.UserRepository;
import tools.jackson.databind.ObjectMapper;

// Every POST, PUT, PATCH and DELETE needs the CSRF header (X-XSRF-TOKEN) to match the XSRF-TOKEN cookie, also when the
// request carries a valid login cookie. Spring Security skips its own check for a request that carries a login token
// (it takes it for an API client's bearer token) and ours is read from a cookie, so for a while every logged-in write
// skipped the check. These tests go over real HTTP, with the login cookie, as the owner and as a customer.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ImportTestcontainers(PostgresContainer.class)
class CsrfEnforcementTests {

	@LocalServerPort
	private int port;

	@Autowired
	private UserRepository users;

	@Autowired
	private PasswordEncoder encoder;

	@Autowired
	private ObjectMapper json;

	@Autowired
	private JdbcTemplate jdbc;

	@Autowired
	private RateLimiter limiter;

	// A valid product form. {serums} becomes the id of the seeded Serums category.
	private static final String PRODUCT = "{\"categoryId\":{serums},\"name\":\"Zz Test CSRF Product\","
			+ "\"description\":\"A test description.\",\"howToUse\":\"Use a little.\",\"sizeLabel\":\"15 ml\","
			+ "\"packagingType\":\"DROPPER\",\"price\":\"2100.00\",\"inStock\":true,\"active\":true}";

	private final HttpClient client = HttpClient.newHttpClient();
	private TestHttp http;
	private Session owner;
	private Session customer;
	private long categoryId;
	private long productId;

	// One real-looking write per kind of request, each a request that works when the token is right. DELETE has no
	// real endpoint yet, so it goes to the product's address (which is answered 405 even for the owner once the token
	// is accepted); the rule is the same for any DELETE added later. {category}, {product} and {serums} are filled
	// in with the ids of what the test set up.
	static Stream<Arguments> writes() {
		return Stream.of(
				Arguments.of("OWNER", "POST", "/api/v1/admin/categories", "{\"name\":\"Zz Test CSRF Created\"}", 201),
				Arguments.of("OWNER", "PUT", "/api/v1/admin/categories/{category}", "{\"name\":\"Zz Test CSRF Renamed\"}",
						200),
				Arguments.of("OWNER", "PUT", "/api/v1/admin/products/{product}", PRODUCT, 200),
				Arguments.of("OWNER", "PATCH", "/api/v1/admin/products/{product}", "{\"inStock\":false}", 200),
				Arguments.of("OWNER", "DELETE", "/api/v1/admin/products/{product}", null, 405),
				Arguments.of("OWNER", "POST", "/api/v1/auth/logout", "", 204),
				Arguments.of("CUSTOMER", "POST", "/api/v1/orders", "{}", 400),
				Arguments.of("CUSTOMER", "POST", "/api/v1/auth/logout", "", 204),
				Arguments.of("CUSTOMER", "PUT", "/api/v1/me/orders/HC-0000", "{}", 405),
				Arguments.of("CUSTOMER", "PATCH", "/api/v1/me/orders/HC-0000", "{}", 405),
				Arguments.of("CUSTOMER", "DELETE", "/api/v1/me/orders/HC-0000", null, 405));
	}

	@BeforeEach
	void ownerAndCustomerAreLoggedIn() throws Exception {
		http = new TestHttp(port);
		limiter.clear();
		owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);
		customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		categoryId = idOf(send("POST", "/api/v1/admin/categories", "{\"name\":\"Zz Test CSRF Category\"}",
				owner.headers()));
		productId = idOf(send("POST", "/api/v1/admin/products", fill(PRODUCT), owner.headers()));
	}

	@AfterEach
	void removeWhatTheTestMade() {
		jdbc.update("DELETE FROM products WHERE name LIKE 'Zz Test%'");
		jdbc.update("DELETE FROM product_categories WHERE name LIKE 'Zz Test%'");
	}

	// ---- a write with a login cookie ----

	@ParameterizedTest(name = "{0}: {1} {2} without the header is 403")
	@MethodSource("writes")
	void aWriteWithoutTheHeaderIs403(String who, String method, String path, String body, int ok) throws Exception {
		Session session = sessionOf(who);

		assertRejectedAndNothingChanged(method, path, body,
				"Cookie", TestHttp.cookieHeader(session.csrfToken(), session.loginCookie()));
	}

	@ParameterizedTest(name = "{0}: {1} {2} with a wrong header is 403")
	@MethodSource("writes")
	void aWriteWithAWrongHeaderIs403(String who, String method, String path, String body, int ok) throws Exception {
		Session session = sessionOf(who);

		assertRejectedAndNothingChanged(method, path, body,
				"Cookie", TestHttp.cookieHeader(session.csrfToken(), session.loginCookie()),
				"X-XSRF-TOKEN", "not-the-token");
	}

	// A header that is a real token, but not the one in the cookie: what a page on another site could only guess at.
	@ParameterizedTest(name = "{0}: {1} {2} with a header that is not the cookie's token is 403")
	@MethodSource("writes")
	void aWriteWithAHeaderThatIsNotTheCookiesTokenIs403(String who, String method, String path, String body, int ok)
			throws Exception {
		Session session = sessionOf(who);
		String someoneElsesToken = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");

		assertRejectedAndNothingChanged(method, path, body,
				"Cookie", TestHttp.cookieHeader(session.csrfToken(), session.loginCookie()),
				"X-XSRF-TOKEN", someoneElsesToken);
	}

	@ParameterizedTest(name = "{0}: {1} {2} with the header but no CSRF cookie is 403")
	@MethodSource("writes")
	void aWriteWithTheHeaderButNoCsrfCookieIs403(String who, String method, String path, String body, int ok)
			throws Exception {
		Session session = sessionOf(who);

		assertRejectedAndNothingChanged(method, path, body,
				"Cookie", "hale_session=" + session.loginCookie(),
				"X-XSRF-TOKEN", session.csrfToken());
	}

	@ParameterizedTest(name = "{0}: {1} {2} with the right header goes through")
	@MethodSource("writes")
	void aWriteWithTheRightHeaderGoesThrough(String who, String method, String path, String body, int ok)
			throws Exception {
		Reply reply = send(method, fill(path), fill(body), sessionOf(who).headers());

		assertThat(reply.status()).isEqualTo(ok);
	}

	// Only the whole token counts, not something that merely starts like it or looks like it.
	@ParameterizedTest(name = "a header that is {0} is 403")
	@MethodSource("almostTheToken")
	void aHeaderThatOnlyResemblesTheCookiesTokenIs403(String description, UnaryOperator<String> change)
			throws Exception {
		Reply reply = send("POST", "/api/v1/auth/logout", "", "Cookie",
				TestHttp.cookieHeader(owner.csrfToken(), owner.loginCookie()),
				"X-XSRF-TOKEN", change.apply(owner.csrfToken()));

		assertForbiddenJson(reply);
	}

	static Stream<Arguments> almostTheToken() {
		UnaryOperator<String> start = token -> token.substring(0, token.length() / 2);
		UnaryOperator<String> longer = token -> token + "x";
		UnaryOperator<String> lastCharacterChanged = token -> token.substring(0, token.length() - 1)
				+ (token.endsWith("a") ? "b" : "a");
		return Stream.of(
				Arguments.of("only the start of the cookie's token", start),
				Arguments.of("the cookie's token with a character added", longer),
				Arguments.of("the cookie's token with its last character changed", lastCharacterChanged));
	}

	// The 403 sets a fresh XSRF-TOKEN cookie (as every response does), so a page whose CSRF cookie was lost can read
	// it and send the request again.
	@Test
	void aRejectedWriteHandsOutACsrfCookieAndTheRetryWorks() throws Exception {
		Reply rejected = send("POST", "/api/v1/auth/logout", "", "Cookie", "hale_session=" + owner.loginCookie());

		assertThat(rejected.status()).isEqualTo(403);
		String fresh = rejected.cookieValue("XSRF-TOKEN");
		assertThat(fresh).isNotBlank();

		Reply retried = send("POST", "/api/v1/auth/logout", "", "Cookie",
				TestHttp.cookieHeader(fresh, owner.loginCookie()), "X-XSRF-TOKEN", fresh);

		assertThat(retried.status()).isEqualTo(204);
	}

	// ---- reads are not affected ----

	@ParameterizedTest(name = "{0} /api/v1/admin/products with a login cookie and no header is {1}")
	@MethodSource("reads")
	void readsNeedNoCsrfHeader(String method, int expected) throws Exception {
		Reply reply = send(method, "/api/v1/admin/products", null,
				"Cookie", TestHttp.cookieHeader(owner.csrfToken(), owner.loginCookie()));

		assertThat(reply.status()).isEqualTo(expected);
	}

	static Stream<Arguments> reads() {
		return Stream.of(Arguments.of("GET", 200), Arguments.of("HEAD", 200), Arguments.of("OPTIONS", 200));
	}

	// ---- without a login ----

	@Test
	void aWriteWithoutALoginAndWithoutTheHeaderIsStill403() throws Exception {
		Reply reply = send("POST", "/api/v1/orders", "{}");

		assertForbiddenJson(reply);
	}

	@Test
	void aGuestWriteWithTheRightHeaderStillGoesThrough() throws Exception {
		Reply reply = http.postWithCsrf("/api/v1/orders", "{}");

		assertThat(reply.status()).isEqualTo(400);
	}

	// A login cookie that is expired, tampered with or signed with another key counts as no login, so the header is
	// needed exactly as for a guest.
	@Test
	void aWriteWithABrokenLoginCookieStillNeedsTheHeader() throws Exception {
		String csrf = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");
		String cookies = TestHttp.cookieHeader(csrf, "not.a.real.token");

		assertForbiddenJson(send("POST", "/api/v1/orders", "{}", "Cookie", cookies));
		assertThat(send("POST", "/api/v1/orders", "{}", "Cookie", cookies, "X-XSRF-TOKEN", csrf).status())
				.isEqualTo(400);
	}

	// ---- helpers ----

	private Session sessionOf(String who) {
		return who.equals("OWNER") ? owner : customer;
	}

	private String fill(String template) {
		if (template == null) {
			return null;
		}
		return template
				.replace("{category}", String.valueOf(categoryId))
				.replace("{product}", String.valueOf(productId))
				.replace("{serums}", String.valueOf(jdbc.queryForObject(
						"SELECT id FROM product_categories WHERE name = 'Serums'", Long.class)));
	}

	private long idOf(Reply created) throws Exception {
		assertThat(created.status()).as("set-up request: %s", created.body()).isEqualTo(201);
		return json.readTree(created.body()).get("id").asLong();
	}

	// The request is turned away with the standard 403, and the test data is exactly as it was before it.
	private void assertRejectedAndNothingChanged(String method, String path, String body, String... headers)
			throws Exception {
		String before = snapshot();

		Reply reply = send(method, fill(path), fill(body), headers);

		assertForbiddenJson(reply);
		assertThat(snapshot()).isEqualTo(before);
	}

	private void assertForbiddenJson(Reply reply) throws Exception {
		assertThat(reply.status()).isEqualTo(403);
		assertThat(json.readTree(reply.body()).get("code").asString()).isEqualTo("FORBIDDEN");
		assertThat(reply.headers().firstValue("Content-Type")).hasValue("application/json");
	}

	// Everything this test class puts in the catalogue, as text, to compare before and after a rejected request.
	private String snapshot() {
		return jdbc.queryForList("SELECT * FROM product_categories WHERE name LIKE 'Zz Test%' ORDER BY id").toString()
				+ jdbc.queryForList("SELECT * FROM products WHERE name LIKE 'Zz Test%' ORDER BY id").toString();
	}

	// Any method, because TestHttp has no DELETE or HEAD. A null body sends none.
	private Reply send(String method, String path, String body, String... headers) throws Exception {
		HttpRequest.Builder request = HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
		for (int i = 0; i < headers.length; i += 2) {
			request.header(headers[i], headers[i + 1]);
		}
		if (body != null) {
			request.header("Content-Type", "application/json");
		}
		request.method(method, body == null ? BodyPublishers.noBody() : BodyPublishers.ofString(body));
		HttpResponse<String> response = client.send(request.build(), HttpResponse.BodyHandlers.ofString());
		return new Reply(response.statusCode(), response.headers(), response.body());
	}

}
