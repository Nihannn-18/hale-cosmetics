package lk.halecosmetics.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.security.crypto.password.PasswordEncoder;

import lk.halecosmetics.backend.PostgresContainer;
import lk.halecosmetics.backend.TestHttp;
import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.common.Normalise;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ImportTestcontainers(PostgresContainer.class)
class RegistrationTests {

	private static final String PASSWORD = "a-long-enough-password";

	@LocalServerPort
	private int port;

	@Autowired
	private UserRepository users;

	@Autowired
	private CustomerRepository customers;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Autowired
	private ObjectMapper json;

	private TestHttp http;

	@BeforeEach
	void client() {
		http = new TestHttp(port);
	}

	private static String uniqueEmail() {
		return "reg-" + UUID.randomUUID() + "@example.test";
	}

	// Phone numbers are unique per test too, so one test's guests never match another test's registrations.
	private static String uniquePhone() {
		long n = Math.abs(UUID.randomUUID().getMostSignificantBits() % 90_000_000L) + 10_000_000L;
		return "07" + n;
	}

	private Reply register(String name, String email, String phone, String password) throws Exception {
		return http.postWithCsrf("/api/v1/auth/register",
				json.writeValueAsString(Map.of("fullName", name, "email", email, "phone", phone, "password", password)));
	}

	private JsonNode body(Reply reply) throws Exception {
		return json.readTree(reply.body());
	}

	private Customer guest(String name, String email, String phone) {
		return customers.save(Customer.guest(name, phone, email));
	}

	@Test
	void registeringCreatesACustomerAccountAndLogsThemIn() throws Exception {
		String email = uniqueEmail();

		Reply reply = register("Nimali Perera", email, uniquePhone(), PASSWORD);

		assertThat(reply.status()).isEqualTo(201);
		JsonNode session = body(reply);
		assertThat(session.get("role").asString()).isEqualTo("CUSTOMER");
		assertThat(session.get("email").asString()).isEqualTo(email);
		assertThat(session.get("fullName").asString()).isEqualTo("Nimali Perera");
		assertThat(session.get("customerId").asLong()).isPositive();
		String cookie = reply.setCookie("hale_session");
		assertThat(cookie).contains("HttpOnly").contains("Secure").contains("SameSite=Strict").contains("Max-Age=604800");

		Reply me = http.get("/api/v1/auth/me", "Cookie", "hale_session=" + reply.cookieValue("hale_session"));
		assertThat(me.status()).isEqualTo(200);
		assertThat(body(me).get("userId").asLong()).isEqualTo(session.get("userId").asLong());
	}

	@Test
	void thePasswordIsStoredOnlyAsAHashAndNeverReturned() throws Exception {
		String email = uniqueEmail();

		Reply reply = register("Nimali Perera", email, uniquePhone(), PASSWORD);

		assertThat(reply.body()).doesNotContain(PASSWORD).doesNotContainIgnoringCase("password");
		User user = users.findByEmailIgnoreCase(email).orElseThrow();
		assertThat(user.getPasswordHash()).isNotEqualTo(PASSWORD);
		assertThat(passwordEncoder.matches(PASSWORD, user.getPasswordHash())).isTrue();
		assertThat(user.getRole()).isEqualTo(Role.CUSTOMER);
	}

	@Test
	void emailAndPhoneAreStoredNormalised() throws Exception {
		String email = uniqueEmail();

		Reply reply = register("  Nimali Perera ", "  " + email.toUpperCase() + " ", "+94 77 123 4567", PASSWORD);

		assertThat(reply.status()).isEqualTo(201);
		Customer customer = customers.findById(body(reply).get("customerId").asLong()).orElseThrow();
		assertThat(customer.getEmail()).isEqualTo(email);
		assertThat(customer.getPhone()).isEqualTo("94771234567");
		assertThat(customer.getFullName()).isEqualTo("Nimali Perera");
		assertThat(users.findByEmailIgnoreCase(email)).isPresent();
	}

	@Test
	void anEmailThatAlreadyHasAnAccountIs409IgnoringCase() throws Exception {
		String email = uniqueEmail();
		register("First Person", email, uniquePhone(), PASSWORD);

		Reply again = register("Second Person", email.toUpperCase(), uniquePhone(), PASSWORD);

		assertThat(again.status()).isEqualTo(409);
		assertThat(body(again).get("code").asString()).isEqualTo("EMAIL_TAKEN");
		assertThat(again.setCookie("hale_session")).isNull();
	}

	@Test
	void twoRegistrationsAtTheSameTimeForOneEmailMakeOneAccountAndNeverAServerError() throws Exception {
		String email = uniqueEmail();
		String phone = uniquePhone();
		ExecutorService pool = Executors.newFixedThreadPool(5);
		try {
			List<Callable<Integer>> attempts = new ArrayList<>();
			for (int i = 0; i < 5; i++) {
				attempts.add(() -> register("Racer", email, phone, PASSWORD).status());
			}
			List<Integer> statuses = new ArrayList<>();
			for (Future<Integer> result : pool.invokeAll(attempts)) {
				statuses.add(result.get());
			}

			assertThat(statuses).filteredOn(status -> status == 201).hasSize(1);
			assertThat(statuses).filteredOn(status -> status != 201).containsOnly(409);
		}
		finally {
			pool.shutdownNow();
		}
	}

	@Test
	void registrationNeedsTheCsrfToken() throws Exception {
		Reply reply = http.post("/api/v1/auth/register", "{}");

		assertThat(reply.status()).isEqualTo(403);
	}

	@Test
	void invalidValuesAreRejectedWithTheStandardErrorShape() throws Exception {
		Reply reply = register("", "not-an-email", "12345", "short");

		assertThat(reply.status()).isEqualTo(400);
		JsonNode error = body(reply);
		assertThat(error.get("code").asString()).isEqualTo("VALIDATION_FAILED");
		assertThat(error.get("fieldErrors").toString()).contains("fullName").contains("email").contains("phone")
				.contains("password");
	}

	@Test
	void aPasswordOfNineCharactersIsTooShortAndTenIsEnough() throws Exception {
		assertThat(register("Short", uniqueEmail(), uniquePhone(), "123456789").status()).isEqualTo(400);
		assertThat(register("Enough", uniqueEmail(), uniquePhone(), "1234567890").status()).isEqualTo(201);
	}

	@Test
	void aPhoneThatIsNotSriLankanIsRejectedOnThePhoneField() throws Exception {
		Reply reply = register("Nimali", uniqueEmail(), "+1 202 555 0143", PASSWORD);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(body(reply).get("fieldErrors").toString()).contains("phone");
	}

	// ---- linking an account to an earlier guest record (decided 2026-11-09) ----

	@Test
	void anAccountLinksToAGuestRecordWhenBothEmailAndPhoneMatch() throws Exception {
		String email = uniqueEmail();
		String phone = uniquePhone();
		Customer earlier = guest("Guest Nimali", email, Normalise.phone(phone));

		Reply reply = register("Nimali Perera", email, phone, PASSWORD);

		assertThat(reply.status()).isEqualTo(201);
		assertThat(body(reply).get("customerId").asLong()).isEqualTo(earlier.getId());
		Customer linked = customers.findById(earlier.getId()).orElseThrow();
		assertThat(linked.getUserId()).isEqualTo(body(reply).get("userId").asLong());
	}

	@Test
	void theLinkIgnoresHowTheEmailAndPhoneWereTyped() throws Exception {
		String email = uniqueEmail();
		String phone = uniquePhone();
		Customer earlier = guest("Guest Nimali", email, Normalise.phone(phone));

		Reply reply = register("Nimali", "  " + email.toUpperCase() + "  ", "+94 " + phone.substring(1), PASSWORD);

		assertThat(body(reply).get("customerId").asLong()).isEqualTo(earlier.getId());
	}

	@Test
	void anEmailAloneIsNotEnoughToClaimSomeonesHistory() throws Exception {
		String email = uniqueEmail();
		Customer someoneElse = guest("Someone Else", email, Normalise.phone(uniquePhone()));

		Reply reply = register("Nimali", email, uniquePhone(), PASSWORD);

		assertThat(reply.status()).isEqualTo(201);
		assertThat(body(reply).get("customerId").asLong()).isNotEqualTo(someoneElse.getId());
		assertThat(customers.findById(someoneElse.getId()).orElseThrow().getUserId()).isNull();
	}

	@Test
	void aPhoneAloneIsNotEnoughEither() throws Exception {
		String phone = uniquePhone();
		Customer someoneElse = guest("Someone Else", uniqueEmail(), Normalise.phone(phone));

		Reply reply = register("Nimali", uniqueEmail(), phone, PASSWORD);

		assertThat(body(reply).get("customerId").asLong()).isNotEqualTo(someoneElse.getId());
		assertThat(customers.findById(someoneElse.getId()).orElseThrow().getUserId()).isNull();
	}

	@Test
	void aGuestRecordThatAlreadyBelongsToAnAccountIsNeverTakenOver() throws Exception {
		String email = uniqueEmail();
		String phone = uniquePhone();
		Customer first = register("First", email, phone, PASSWORD).status() == 201
				? customers.findByUserId(users.findByEmailIgnoreCase(email).orElseThrow().getId()).orElseThrow()
				: null;
		assertThat(first).isNotNull();

		// The same phone and a new email: the record is already linked, so this gets a fresh one.
		Reply reply = register("Second", uniqueEmail(), phone, PASSWORD);

		assertThat(reply.status()).isEqualTo(201);
		assertThat(body(reply).get("customerId").asLong()).isNotEqualTo(first.getId());
		assertThat(customers.findById(first.getId()).orElseThrow().getUserId()).isEqualTo(first.getUserId());
	}

}
