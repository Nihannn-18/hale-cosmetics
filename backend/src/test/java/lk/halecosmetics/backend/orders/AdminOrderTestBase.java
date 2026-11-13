package lk.halecosmetics.backend.orders;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.springframework.boot.test.context.SpringBootTest;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// Shared set-up for the owner's order tests (all of them inherit this one configuration, so Spring starts one
// application for them): a logged-in owner, orders written straight into the database in any status and at any time
// (so a test needs no lifecycle to reach "Dispatched"), a delivery fee so a delivery order's total differs from its
// subtotal, no limits in the way, and Hibernate counting its queries.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"hale.delivery.flat-fee=450", "hale.bank.name=", "hale.bank.account-name=", "hale.bank.account-number=",
		"hale.rate-limit.order-per-hour=1000", "hale.rate-limit.lookup-per-minute=1000",
		"spring.jpa.properties.hibernate.generate_statistics=true" })
abstract class AdminOrderTestBase extends OrderTestBase {

	static final String ADMIN_ORDERS = "/api/v1/admin/orders";

	protected Session owner;

	@BeforeEach
	void theOwnerIsLoggedIn() throws Exception {
		owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);
	}

	protected Reply ownerGet(String path) throws Exception {
		return http.get(path, owner.headers());
	}

	protected Reply ownerPatch(String path, Object body) throws Exception {
		return http.patch(path, json.writeValueAsString(body), owner.headers());
	}

	// Asks to move an order to a status, the way the dashboard's buttons will.
	protected Reply moveTo(long orderId, String status) throws Exception {
		return ownerPatch(ADMIN_ORDERS + "/" + orderId + "/status", Map.of("status", status));
	}

	protected long insertOrder(OrderStatus status, FulfilmentType fulfilment) {
		return insertOrder("Nimali Perera", "94771234567", status, fulfilment, Instant.now());
	}

	protected long insertOrder(String customerName, String phone, OrderStatus status, FulfilmentType fulfilment,
			Instant createdAt) {
		return insertOrder("ORD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(), customerName, phone,
				status, fulfilment, createdAt);
	}

	// An order written directly into the database: a customer with a unique test email, and an order with 100.00 and
	// no fee (so subtotal, fee and total always agree), for delivery with an address.
	protected long insertOrder(String orderNo, String customerName, String phone, OrderStatus status,
			FulfilmentType fulfilment, Instant createdAt) {
		long customerId = jdbc.queryForObject("""
				INSERT INTO customers (full_name, phone, email) VALUES (?, ?, ?) RETURNING id""", Long.class,
				customerName, phone, uniqueEmail());
		return jdbc.queryForObject("""
				INSERT INTO orders (order_no, customer_id, fulfilment_type, delivery_address, payment_preference, status,
				  subtotal, delivery_fee, total, created_at)
				VALUES (?, ?, ?, ?, 'CASH', ?, 100.00, 0.00, 100.00, ?) RETURNING id""", Long.class, orderNo, customerId,
				fulfilment.name(), fulfilment == FulfilmentType.DELIVERY ? "12 Galle Road, Panadura" : null,
				status.name(), OffsetDateTime.ofInstant(createdAt, ZoneOffset.UTC));
	}

	protected void insertItem(long orderId, long productId, String name, String unitPrice, int quantity) {
		jdbc.update("""
				INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
				VALUES (?, ?, ?, ?::numeric, ?, ?::numeric * ?)""", orderId, productId, name, unitPrice, quantity,
				unitPrice, quantity);
	}

	protected String statusInDatabase(long orderId) {
		return jdbc.queryForObject("SELECT status FROM orders WHERE id = ?", String.class, orderId);
	}

	protected static List<String> orderNos(JsonNode page) {
		List<String> numbers = new ArrayList<>();
		page.get("items").forEach(item -> numbers.add(item.get("orderNo").asString()));
		return numbers;
	}

	protected String orderNoInDatabase(long orderId) {
		return jdbc.queryForObject("SELECT order_no FROM orders WHERE id = ?", String.class, orderId);
	}

}
