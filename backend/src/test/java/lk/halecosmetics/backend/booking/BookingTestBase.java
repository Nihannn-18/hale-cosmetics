package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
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
import lk.halecosmetics.backend.common.RateLimiter;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

// Shared set-up for the booking tests, which run over real HTTP against a throwaway PostgreSQL. Everything a test makes
// is recognisable (every customer's email ends in the test domain below, extra services and resources are named
// "Zz Test ..."), so the clean-up removes only that and the seeded services and resources stay exactly as they were. The
// limits are out of the way so a test can ask as often as it needs; Hibernate counts its queries so a test can check
// that a list does not run one query per appointment.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"hale.rate-limit.lookup-per-minute=1000", "hale.rate-limit.booking-per-hour=1000",
		"spring.jpa.properties.hibernate.generate_statistics=true" })
@ImportTestcontainers(PostgresContainer.class)
abstract class BookingTestBase {

	static final String TEST_EMAIL_DOMAIN = "@booking.example.test";
	static final String CONSULTATION = "/api/v1/appointments/consultation";
	static final String APPOINTMENTS = "/api/v1/appointments";

	@LocalServerPort
	protected int port;

	@Autowired
	protected UserRepository users;

	@Autowired
	protected PasswordEncoder encoder;

	@Autowired
	protected ObjectMapper json;

	@Autowired
	protected JdbcTemplate jdbc;

	@Autowired
	protected RateLimiter limiter;

	protected TestHttp http;

	@BeforeEach
	void aFreshClientWithAFullAllowance() {
		http = new TestHttp(port);
		limiter.clear();
	}

	@AfterEach
	void removeWhatTheTestMade() {
		String testCustomers = "(SELECT id FROM customers WHERE email LIKE '%" + TEST_EMAIL_DOMAIN + "')";
		jdbc.update("DELETE FROM consultation_records WHERE customer_id IN " + testCustomers);
		jdbc.update("DELETE FROM appointments WHERE customer_id IN " + testCustomers);
		jdbc.update("DELETE FROM customers WHERE email LIKE '%" + TEST_EMAIL_DOMAIN + "'");
		jdbc.update("DELETE FROM resources WHERE name LIKE 'Zz Test%'");
		jdbc.update("DELETE FROM services WHERE name LIKE 'Zz Test%'");
	}

	// --- people --------------------------------------------------------------------------------------------------

	protected static String uniqueEmail() {
		return "guest-" + UUID.randomUUID() + TEST_EMAIL_DOMAIN;
	}

	protected static Map<String, Object> customer(String email) {
		return customer("Nimali Perera", "0771234567", email);
	}

	protected static Map<String, Object> customer(String fullName, String phone, String email) {
		Map<String, Object> customer = new LinkedHashMap<>();
		customer.put("fullName", fullName);
		customer.put("phone", phone);
		customer.put("email", email);
		return customer;
	}

	protected long insertCustomer(String phone, String email) {
		return jdbc.queryForObject("""
				INSERT INTO customers (full_name, phone, email) VALUES ('Booking Test', ?, ?) RETURNING id""", Long.class,
				phone, email);
	}

	// A customer record for the logged-in user, the way registration makes one.
	protected long linkedCustomerFor(Session session, String name, String phone, String email) throws Exception {
		long userId = body(http.get("/api/v1/auth/me", session.headers())).get("userId").asLong();
		return jdbc.queryForObject("""
				INSERT INTO customers (user_id, full_name, phone, email) VALUES (?, ?, ?, ?) RETURNING id""", Long.class,
				userId, name, phone, email);
	}

	// A logged-in customer who has an account and a customer record with this phone (stored form) and email.
	protected Session loggedInCustomer(String phone, String email) throws Exception {
		Session session = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		linkedCustomerFor(session, "Account Holder", phone, email);
		return session;
	}

	// --- services and resources ------------------------------------------------------------------------------------

	protected long consultationServiceId() {
		return jdbc.queryForObject("SELECT id FROM services WHERE kind = 'CONSULTATION' AND name = 'Consultation'", Long.class);
	}

	protected long treatmentServiceId() {
		return jdbc.queryForObject("SELECT id FROM services WHERE kind = 'TREATMENT' AND active ORDER BY id LIMIT 1", Long.class);
	}

	protected long insertService(String name, String kind, boolean active) {
		return jdbc.queryForObject("""
				INSERT INTO services (name, price, duration_minutes, kind, active) VALUES (?, 1000.00, 30, ?, ?)
				RETURNING id""", Long.class, name, kind, active);
	}

	protected long staffId() {
		return jdbc.queryForObject("SELECT id FROM resources WHERE type = 'STAFF' AND name NOT LIKE 'Zz Test%' ORDER BY id LIMIT 1", Long.class);
	}

	protected long insertResource(String name, String type) {
		return jdbc.queryForObject("INSERT INTO resources (name, type) VALUES (?, ?) RETURNING id", Long.class, name, type);
	}

	// --- appointments, written straight into the database -----------------------------------------------------------

	protected static OffsetDateTime utc(Instant instant) {
		return OffsetDateTime.ofInstant(instant, ZoneOffset.UTC);
	}

	// An appointment in any status and at any time, without going through the lifecycle. Pass null for what a status does
	// not have (a request has no confirmed time and no resource).
	protected long insertAppointment(long customerId, String refNo, String type, Long serviceId, String status,
			Instant requestedStart, Instant confirmedStart, Instant confirmedEnd, Long resourceId) {
		return jdbc.queryForObject("""
				INSERT INTO appointments (ref_no, customer_id, type, service_id, status, requested_start, confirmed_start,
				  confirmed_end, resource_id)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id""", Long.class, refNo, customerId, type, serviceId, status,
				utc(requestedStart), confirmedStart == null ? null : utc(confirmedStart),
				confirmedEnd == null ? null : utc(confirmedEnd), resourceId);
	}

	// A plain request for a consultation for a customer, the way the website would have saved it.
	protected long insertRequest(long customerId, String refNo) {
		return insertAppointment(customerId, refNo, "CONSULTATION", consultationServiceId(), "REQUESTED", inDays(7), null, null, null);
	}

	protected static String refNo() {
		return "BKG-T" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
	}

	// --- requests ------------------------------------------------------------------------------------------------

	// A time well inside the allowed window, on the hour.
	protected static Instant inDays(int days) {
		return Instant.now().plus(days, ChronoUnit.DAYS).truncatedTo(ChronoUnit.HOURS);
	}

	// A valid guest request for a consultation. Tests change one thing at a time on the returned map.
	protected static Map<String, Object> consultationBody(String email) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("customer", customer(email));
		body.put("requestedStart", inDays(7).toString());
		body.put("notes", "Pigmentation on my cheeks");
		return body;
	}

	// The request the way the website sends it: the CSRF cookie and header, no login.
	protected Reply request(Map<String, Object> body) throws Exception {
		return http.postWithCsrf(CONSULTATION, json.writeValueAsString(body));
	}

	protected Reply requestAs(Session session, Map<String, Object> body) throws Exception {
		return http.post(CONSULTATION, json.writeValueAsString(body), session.headers());
	}

	protected JsonNode body(Reply reply) throws Exception {
		return json.readTree(reply.body());
	}

	protected static List<String> fieldNames(JsonNode error) {
		List<String> names = new ArrayList<>();
		error.get("fieldErrors").forEach(fieldError -> names.add(fieldError.get("field").asString()));
		return names;
	}

	// The reference number of a request that was just made (and a check that it was).
	protected String refNoOf(Reply created) throws Exception {
		assertThat(created.status()).isEqualTo(201);
		return body(created).get("refNo").asString();
	}

	// The guest lookup, the way the Track page will call it: no login, the phone in the query string (URL-encoded).
	protected Reply lookup(String refNo, String phone) throws Exception {
		String query = phone == null ? "" : "?phone=" + URLEncoder.encode(phone, StandardCharsets.UTF_8);
		return http.get(APPOINTMENTS + "/" + refNo + query);
	}

	protected Reply asCustomer(Session session, String path) throws Exception {
		return http.get(path, session.headers());
	}

	protected Map<String, Object> appointmentRow(String refNo) {
		return jdbc.queryForMap("SELECT * FROM appointments WHERE ref_no = ?", refNo);
	}

	protected long countAppointmentsOf(String email) {
		return jdbc.queryForObject("""
				SELECT count(*) FROM appointments a JOIN customers c ON c.id = a.customer_id
				WHERE lower(c.email) = lower(?)""", Long.class, email);
	}

	protected long countCustomers(String email) {
		return jdbc.queryForObject("SELECT count(*) FROM customers WHERE lower(email) = lower(?)", Long.class, email);
	}

}
