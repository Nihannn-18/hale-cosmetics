package lk.halecosmetics.backend.billing;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

// Shared set-up for the billing tests: a logged-in owner, and customers, orders and appointments written straight into the
// database in any status (so a test needs no lifecycle to reach "Completed"). Test data is named "Zz Test ..." so the clean-up
// touches nothing else. Invoices are removed with their payments and lines before the orders and appointments they point at.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ImportTestcontainers(PostgresContainer.class)
public abstract class AdminBillingTestBase {

	public static final String INVOICES = "/api/v1/admin/invoices";

	private static final AtomicInteger NEXT = new AtomicInteger(1);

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

	protected TestHttp http;
	protected Session owner;

	@BeforeEach
	protected void ownerIsLoggedIn() throws Exception {
		http = new TestHttp(port);
		owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);
	}

	// The invoices of the test customers go first (payments, then lines, then the invoices), then what they point at.
	@AfterEach
	protected void removeWhatTheTestMade() {
		String mine = "(SELECT id FROM customers WHERE full_name LIKE 'Zz Test%')";
		String myInvoices = "(SELECT id FROM invoices WHERE customer_id IN " + mine + ")";
		jdbc.update("DELETE FROM payments WHERE invoice_id IN " + myInvoices);
		jdbc.update("DELETE FROM invoice_lines WHERE invoice_id IN " + myInvoices);
		jdbc.update("DELETE FROM invoices WHERE customer_id IN " + mine);
		jdbc.update("DELETE FROM appointments WHERE customer_id IN " + mine);
		jdbc.update("DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE customer_id IN " + mine + ")");
		jdbc.update("DELETE FROM orders WHERE customer_id IN " + mine);
		jdbc.update("DELETE FROM customers WHERE full_name LIKE 'Zz Test%'");
		jdbc.update("DELETE FROM services WHERE name LIKE 'Zz Test%'");
	}

	// --- talking to the API -------------------------------------------------------------------------------------------

	protected Reply ownerGet(String path) throws Exception {
		return http.get(path, owner.headers());
	}

	protected Reply postJson(String path, Object body) throws Exception {
		return http.post(path, json.writeValueAsString(body), owner.headers());
	}

	protected JsonNode body(Reply reply) throws Exception {
		return json.readTree(reply.body());
	}

	// The names of the fields an error answer blames (the whole error as text would also hold the messages).
	protected static List<String> fieldsIn(JsonNode errorBody) {
		List<String> fields = new ArrayList<>();
		errorBody.get("fieldErrors").forEach(error -> fields.add(error.get("field").asString()));
		return fields;
	}

	protected Reply createFor(long orderId) throws Exception {
		return postJson(INVOICES, Map.of("orderId", orderId));
	}

	protected Reply createForAppointment(long appointmentId) throws Exception {
		return postJson(INVOICES, Map.of("appointmentId", appointmentId));
	}

	protected long invoiceFor(long orderId) throws Exception {
		Reply reply = createFor(orderId);
		if (reply.status() != 201) {
			throw new IllegalStateException("Could not invoice the test order: " + reply.status() + " " + reply.body());
		}
		return body(reply).get("id").asLong();
	}

	protected long invoiceForAppointment(long appointmentId) throws Exception {
		Reply reply = createForAppointment(appointmentId);
		if (reply.status() != 201) {
			throw new IllegalStateException("Could not invoice the test appointment: " + reply.status() + " " + reply.body());
		}
		return body(reply).get("id").asLong();
	}

	protected static String paymentsOf(long invoiceId) {
		return INVOICES + "/" + invoiceId + "/payments";
	}

	// A payment through the API, the way the dashboard's dialog sends it.
	protected Reply pay(long invoiceId, String method, String amount) throws Exception {
		return postJson(paymentsOf(invoiceId), Map.of("method", method, "amount", amount));
	}

	protected Reply pay(long invoiceId, Map<String, Object> body) throws Exception {
		return postJson(paymentsOf(invoiceId), body);
	}

	protected Reply voidInvoice(long invoiceId, String reason) throws Exception {
		return http.patch(INVOICES + "/" + invoiceId + "/void", json.writeValueAsString(Map.of("reason", reason)), owner.headers());
	}

	// Rule R4 as it must hold for every invoice in the database after any test: a live invoice is Unpaid, Partially paid or Paid
	// exactly as its payments say, and nothing is ever paid more than its total.
	protected void assertEveryStatusMatchesItsPayments() {
		List<String> wrong = jdbc.queryForList("""
				SELECT i.invoice_no FROM invoices i
				LEFT JOIN (SELECT invoice_id, SUM(amount) AS paid FROM payments GROUP BY invoice_id) p ON p.invoice_id = i.id
				WHERE COALESCE(p.paid, 0) > i.total
				   OR (i.status <> 'VOID' AND i.status <> CASE
				         WHEN COALESCE(p.paid, 0) = 0 THEN 'UNPAID'
				         WHEN COALESCE(p.paid, 0) < i.total THEN 'PARTIALLY_PAID'
				         ELSE 'PAID' END)""", String.class);
		org.assertj.core.api.Assertions.assertThat(wrong).as("invoices whose status or payments are wrong").isEmpty();
	}

	protected int paymentCount(long invoiceId) {
		return jdbc.queryForObject("SELECT count(*) FROM payments WHERE invoice_id = ?", Integer.class, invoiceId);
	}

	protected String statusOf(long invoiceId) {
		return jdbc.queryForObject("SELECT status FROM invoices WHERE id = ?", String.class, invoiceId);
	}

	// An invoice for 2000.00 made through the API from a fresh order.
	protected long anInvoice() throws Exception {
		return invoiceFor(anOrder("CONFIRMED"));
	}

	// --- rows written straight into the database ------------------------------------------------------------------------

	protected static String uniqueEmail() {
		return "zz-test-" + NEXT.getAndIncrement() + "@example.lk";
	}

	protected long customer(String name) {
		return jdbc.queryForObject("INSERT INTO customers (full_name, phone, email) VALUES (?, '94771234567', ?) RETURNING id",
				Long.class, name, uniqueEmail());
	}

	protected long customer() {
		return customer("Zz Test Customer");
	}

	// One line of an order: copied from the catalogue when it was placed, so it needs no product of its own here.
	public record Item(String name, String unitPrice, int quantity) {
	}

	protected static Item item(String name, String unitPrice, int quantity) {
		return new Item(name, unitPrice, quantity);
	}

	// An order for the customer, in the status, with the items and the delivery fee. The subtotal and the total are worked
	// out here the way the order service does, so the row passes the orders table's own checks.
	protected long order(long customerId, String status, String deliveryFee, Item... items) {
		java.math.BigDecimal subtotal = java.math.BigDecimal.ZERO;
		for (Item item : items) {
			subtotal = subtotal.add(new java.math.BigDecimal(item.unitPrice()).multiply(java.math.BigDecimal.valueOf(item.quantity())));
		}
		java.math.BigDecimal fee = new java.math.BigDecimal(deliveryFee);
		boolean delivery = fee.signum() > 0;
		long id = jdbc.queryForObject("""
				INSERT INTO orders (order_no, customer_id, fulfilment_type, delivery_address, payment_preference, status,
				  subtotal, delivery_fee, total)
				VALUES (?, ?, ?, ?, 'CASH', ?, ?, ?, ?) RETURNING id""", Long.class, "ORD-T" + String.format("%05d", NEXT.getAndIncrement()),
				customerId, delivery ? "DELIVERY" : "COLLECTION", delivery ? "12 Galle Road, Panadura" : null, status, subtotal, fee,
				subtotal.add(fee));
		for (Item item : items) {
			jdbc.update("""
					INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
					VALUES (?, (SELECT min(id) FROM products), ?, ?::numeric, ?, ?::numeric * ?)""", id, item.name(), item.unitPrice(),
					item.quantity(), item.unitPrice(), item.quantity());
		}
		return id;
	}

	protected long order(String status, String deliveryFee, Item... items) {
		return order(customer(), status, deliveryFee, items);
	}

	// A plain order with one item for 2000.00 and no delivery fee.
	protected long anOrder(String status) {
		return order(status, "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
	}

	protected long service(String name, String price, String kind) {
		return jdbc.queryForObject("""
				INSERT INTO services (name, description, price, duration_minutes, kind) VALUES (?, 'Test', ?::numeric, 30, ?) RETURNING id""",
				Long.class, name, price, kind);
	}

	// Every appointment is on its own day far ahead, so two never clash on the staff member's diary (rule R3's constraint).
	private static final AtomicInteger NEXT_DAY = new AtomicInteger(0);

	// An appointment for the customer, in the status, for the service (null for none, which a consultation may have).
	protected long appointment(long customerId, String status, String type, Long serviceId) {
		OffsetDateTime start = OffsetDateTime.of(2033, 1, 1, 10, 0, 0, 0, ZoneOffset.UTC).plusDays(NEXT_DAY.getAndIncrement());
		boolean confirmed = status.equals("CONFIRMED") || status.equals("COMPLETED");
		return jdbc.queryForObject("""
				INSERT INTO appointments (ref_no, customer_id, type, service_id, requested_start, confirmed_start, confirmed_end,
				  resource_id, status)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id""", Long.class, "BKG-T" + String.format("%05d", NEXT.getAndIncrement()),
				customerId, type, serviceId, start, confirmed ? start : null, confirmed ? start.plusMinutes(30) : null,
				confirmed ? jdbc.queryForObject("SELECT id FROM resources WHERE type = 'STAFF' ORDER BY id LIMIT 1", Long.class) : null, status);
	}

	protected long treatment(String status, long serviceId) {
		return appointment(customer(), status, "TREATMENT", serviceId);
	}

	protected long consultation(String status, Long serviceId) {
		return appointment(customer(), status, "CONSULTATION", serviceId);
	}

	protected long payment(long invoiceId, String method, String amount, String paidOn, String reference) {
		return jdbc.queryForObject("""
				INSERT INTO payments (invoice_id, method, amount, paid_on, reference) VALUES (?, ?, ?::numeric, ?::date, ?) RETURNING id""",
				Long.class, invoiceId, method, amount, paidOn, reference);
	}

	// The state a void invoice is in, written directly (voiding itself is the next pull request).
	protected void markVoid(long invoiceId, String reason) {
		jdbc.update("UPDATE invoices SET status = 'VOID', voided_reason = ? WHERE id = ?", reason, invoiceId);
	}

	protected static LocalDate todayInColombo() {
		return LocalDate.now(ZoneId.of("Asia/Colombo"));
	}

	protected int invoiceCount() {
		return jdbc.queryForObject("SELECT count(*) FROM invoices", Integer.class);
	}

	protected int invoiceCountFor(long customerId) {
		return jdbc.queryForObject("SELECT count(*) FROM invoices WHERE customer_id = ?", Integer.class, customerId);
	}

	// Fires every call at the same moment, from different threads, and gives back what each one got.
	protected <T> List<T> atTheSameTime(List<Callable<T>> calls) throws Exception {
		ExecutorService pool = Executors.newFixedThreadPool(calls.size());
		try {
			CountDownLatch ready = new CountDownLatch(calls.size());
			CountDownLatch go = new CountDownLatch(1);
			List<Future<T>> replies = new ArrayList<>();
			for (Callable<T> call : calls) {
				replies.add(pool.submit(() -> {
					ready.countDown();
					go.await();
					return call.call();
				}));
			}
			ready.await();
			go.countDown();
			List<T> results = new ArrayList<>();
			for (Future<T> reply : replies) {
				results.add(reply.get(60, TimeUnit.SECONDS));
			}
			return results;
		} finally {
			pool.shutdownNow();
		}
	}

	// The invoice's own numbers, read straight from the database, to check the API against.
	protected Map<String, Object> row(long invoiceId) {
		return new LinkedHashMap<>(jdbc.queryForMap("SELECT * FROM invoices WHERE id = ?", invoiceId));
	}

}
