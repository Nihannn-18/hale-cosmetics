package lk.halecosmetics.backend.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.security.crypto.password.PasswordEncoder;

import lk.halecosmetics.backend.PostgresContainer;
import lk.halecosmetics.backend.TestHttp;
import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import lk.halecosmetics.backend.auth.UserRepository;
import tools.jackson.databind.ObjectMapper;

// Every catalogue admin endpoint is for the owner only: no login is 401, a customer's login is 403. Checked on
// all of them, so a new endpoint added outside /api/v1/admin/** cannot slip by unnoticed in a review.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ImportTestcontainers(PostgresContainer.class)
class AdminAccessTests {

	@LocalServerPort
	private int port;

	@Autowired
	private UserRepository users;

	@Autowired
	private PasswordEncoder encoder;

	@Autowired
	private ObjectMapper json;

	private TestHttp http;
	private Session customer;

	static Stream<Arguments> adminEndpoints() {
		return Stream.of(
				Arguments.of("GET", "/api/v1/admin/products"),
				Arguments.of("GET", "/api/v1/admin/products/1"),
				Arguments.of("POST", "/api/v1/admin/products"),
				Arguments.of("PUT", "/api/v1/admin/products/1"),
				Arguments.of("PATCH", "/api/v1/admin/products/1"),
				Arguments.of("POST", "/api/v1/admin/products/1/image"),
				Arguments.of("GET", "/api/v1/admin/categories"),
				Arguments.of("POST", "/api/v1/admin/categories"),
				Arguments.of("PUT", "/api/v1/admin/categories/1"),
				Arguments.of("GET", "/api/v1/admin/services"),
				Arguments.of("GET", "/api/v1/admin/services/1"),
				Arguments.of("POST", "/api/v1/admin/services"),
				Arguments.of("PUT", "/api/v1/admin/services/1"),
				Arguments.of("PATCH", "/api/v1/admin/services/1"));
	}

	@BeforeEach
	void aCustomerIsLoggedIn() throws Exception {
		http = new TestHttp(port);
		customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
	}

	private Reply call(String method, String path, String[] headers) throws Exception {
		return switch (method) {
			case "GET" -> http.get(path, headers);
			case "POST" -> http.post(path, "{}", headers);
			case "PUT" -> http.put(path, "{}", headers);
			default -> http.patch(path, "{}", headers);
		};
	}

	@ParameterizedTest(name = "{0} {1} without a login is 401")
	@MethodSource("adminEndpoints")
	void withoutALoginIs401(String method, String path) throws Exception {
		String csrf = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");

		Reply reply = call(method, path, new String[] { "Cookie", TestHttp.cookieHeader(csrf, null), "X-XSRF-TOKEN", csrf });

		assertThat(reply.status()).isEqualTo(401);
	}

	@ParameterizedTest(name = "{0} {1} as a customer is 403")
	@MethodSource("adminEndpoints")
	void asACustomerIs403(String method, String path) throws Exception {
		Reply reply = call(method, path, customer.headers());

		assertThat(reply.status()).isEqualTo(403);
		assertThat(json.readTree(reply.body()).get("code").asString()).isEqualTo("FORBIDDEN");
	}

}
