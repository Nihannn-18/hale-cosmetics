package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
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

// Shared set-up for the order tests, which run over real HTTP against a throwaway PostgreSQL. Everything a test makes
// is recognisable (products are named "Zz Test ..." and every customer's email ends in the test domain below), so the
// clean-up removes only that and the seeded catalogue, which other tests count, stays exactly as it was.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ImportTestcontainers(PostgresContainer.class)
abstract class OrderTestBase {

	static final String TEST_EMAIL_DOMAIN = "@orders.example.test";
	static final String ORDERS = "/api/v1/orders";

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
		jdbc.update("DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE customer_id IN "
				+ testCustomers + ")");
		jdbc.update("DELETE FROM orders WHERE customer_id IN " + testCustomers);
		jdbc.update("DELETE FROM customers WHERE email LIKE '%" + TEST_EMAIL_DOMAIN + "'");
		jdbc.update("DELETE FROM products WHERE name LIKE 'Zz Test%'");
	}

	protected long product(String name, String price) {
		return product(name, price, true, true);
	}

	protected long product(String name, String price, boolean inStock, boolean active) {
		return jdbc.queryForObject("""
				INSERT INTO products (category_id, name, packaging_type, price, in_stock, active)
				VALUES ((SELECT id FROM product_categories WHERE name = 'Serums'), ?, 'DROPPER', ?, ?, ?)
				RETURNING id""", Long.class, name, new BigDecimal(price), inStock, active);
	}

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

	protected static Map<String, Object> line(long productId, int quantity) {
		Map<String, Object> line = new LinkedHashMap<>();
		line.put("productId", productId);
		line.put("quantity", quantity);
		return line;
	}

	// A valid guest order for collection and cash. Tests change one thing at a time on the returned map.
	protected static Map<String, Object> orderBody(String email, List<Map<String, Object>> items) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("customer", customer(email));
		body.put("fulfilmentType", "COLLECTION");
		body.put("paymentPreference", "CASH");
		body.put("items", items);
		return body;
	}

	// The order the way the website sends it: the CSRF cookie and header, no login.
	protected Reply place(Map<String, Object> body) throws Exception {
		return http.postWithCsrf(ORDERS, json.writeValueAsString(body));
	}

	protected Reply placeAs(Session session, Map<String, Object> body) throws Exception {
		return http.post(ORDERS, json.writeValueAsString(body), session.headers());
	}

	protected JsonNode body(Reply reply) throws Exception {
		return json.readTree(reply.body());
	}

	protected static List<String> fieldNames(JsonNode error) {
		List<String> names = new ArrayList<>();
		error.get("fieldErrors").forEach(fieldError -> names.add(fieldError.get("field").asString()));
		return names;
	}

	protected long countCustomers(String email) {
		return jdbc.queryForObject("SELECT count(*) FROM customers WHERE lower(email) = lower(?)", Long.class, email);
	}

	protected long countOrdersOf(String email) {
		return jdbc.queryForObject("""
				SELECT count(*) FROM orders o JOIN customers c ON c.id = o.customer_id
				WHERE lower(c.email) = lower(?)""", Long.class, email);
	}

	protected Map<String, Object> orderRow(String orderNo) {
		return jdbc.queryForMap("SELECT * FROM orders WHERE order_no = ?", orderNo);
	}

	// The reference number of an order that was just placed (and a check that it was).
	protected String orderNoOf(Reply placed) throws Exception {
		assertThat(placed.status()).isEqualTo(201);
		return body(placed).get("orderNo").asString();
	}

	// The guest lookup, the way the Track page calls it: no login, the phone in the query string (URL-encoded, because
	// a "+" or a space in a phone number would otherwise be misread).
	protected Reply lookup(String orderNo, String phone) throws Exception {
		String query = phone == null ? "" : "?phone=" + URLEncoder.encode(phone, StandardCharsets.UTF_8);
		return http.get(ORDERS + "/" + orderNo + query);
	}

	protected Reply asCustomer(Session session, String path) throws Exception {
		return http.get(path, session.headers());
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

	protected long ordersOfCustomer(long customerId) {
		return jdbc.queryForObject("SELECT count(*) FROM orders WHERE customer_id = ?", Long.class, customerId);
	}

}
