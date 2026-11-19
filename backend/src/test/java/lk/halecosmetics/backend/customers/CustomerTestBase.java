package lk.halecosmetics.backend.customers;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.AfterEach;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.billing.AdminBillingTestBase;
import tools.jackson.databind.JsonNode;

// Shared set-up for the customer directory tests: customers with the name, phone, email and address a test needs, linked to an
// account or left as guests, and consultation records in any state. Test data is named "Zz Test ..." (as in the billing tests, whose
// base this extends) so the clean-up touches nothing else. Each test searches with a marker of its own, because the database also
// holds customers from other tests.
abstract class CustomerTestBase extends AdminBillingTestBase {

	protected static final String CUSTOMERS = "/api/v1/admin/customers";

	private static final AtomicInteger NEXT_ACCOUNT = new AtomicInteger(1);

	// Consultation records point at the appointments and customers the base removes next, and an account's user at the customer.
	// Runs before the base's own clean-up (a subclass's @AfterEach goes first).
	@AfterEach
	void removeWhatOnlyTheCustomerTestsMade() {
		String mine = "(SELECT id FROM customers WHERE full_name LIKE 'Zz Test%')";
		jdbc.update("DELETE FROM consultation_records WHERE customer_id IN " + mine);
		jdbc.update("UPDATE customers SET user_id = NULL WHERE full_name LIKE 'Zz Test%'");
		jdbc.update("DELETE FROM users WHERE email LIKE 'zz-test-acct-%'");
	}

	protected long person(String name, String phone, String email, String address) {
		return jdbc.queryForObject("INSERT INTO customers (full_name, phone, email, address) VALUES (?, ?, ?, ?) RETURNING id", Long.class,
				name, phone, email, address);
	}

	protected long person(String name, String phone, String email) {
		return person(name, phone, email, null);
	}

	// A guest with a phone and email of their own, named for the marker.
	protected long person(String name) {
		return person(name, "94771234567", uniqueEmail());
	}

	// The person registered: the customer record now belongs to an account.
	protected void withAccount(long customerId) {
		long user = jdbc.queryForObject("INSERT INTO users (email, password_hash, role) VALUES (?, 'x', 'CUSTOMER') RETURNING id", Long.class,
				"zz-test-acct-" + NEXT_ACCOUNT.getAndIncrement() + "@example.lk");
		jdbc.update("UPDATE customers SET user_id = ? WHERE id = ?", user, customerId);
	}

	// A consultation that happened (Completed) with the owner's outcome recorded on it, daysAgo days ago.
	protected long record(long customerId, String outcome, boolean revoked, int daysAgo, String notes) {
		long appointment = appointment(customerId, "COMPLETED", "CONSULTATION", null);
		return jdbc.queryForObject("""
				INSERT INTO consultation_records (appointment_id, customer_id, outcome, notes, revoked, revoked_reason, created_at)
				VALUES (?, ?, ?, ?, ?, ?, now() - make_interval(days => ?)) RETURNING id""", Long.class, appointment, customerId, outcome, notes,
				revoked, revoked ? "Test revoke" : null, daysAgo);
	}

	protected long record(long customerId, String outcome, int daysAgo) {
		return record(customerId, outcome, false, daysAgo, null);
	}

	protected static String encoded(String text) {
		return URLEncoder.encode(text, StandardCharsets.UTF_8);
	}

	// The page of customers for a search, as the API sends it.
	protected JsonNode list(String query) throws Exception {
		Reply reply = ownerGet(CUSTOMERS + "?" + query);
		org.assertj.core.api.Assertions.assertThat(reply.status()).as(reply.body()).isEqualTo(200);
		return body(reply);
	}

	protected JsonNode search(String text) throws Exception {
		return list("q=" + encoded(text) + "&size=100");
	}

	protected JsonNode detail(long id) throws Exception {
		Reply reply = ownerGet(CUSTOMERS + "/" + id);
		org.assertj.core.api.Assertions.assertThat(reply.status()).as(reply.body()).isEqualTo(200);
		return body(reply);
	}

	// The row of a customer in a page, or null when the customer is not in it.
	protected static JsonNode rowOf(JsonNode page, long id) {
		for (JsonNode row : page.get("items")) {
			if (row.get("id").asLong() == id) {
				return row;
			}
		}
		return null;
	}

	protected static List<String> namesIn(JsonNode page) {
		List<String> names = new ArrayList<>();
		page.get("items").forEach(row -> names.add(row.get("fullName").asString()));
		return names;
	}

	protected static List<String> keys(JsonNode object) {
		return new ArrayList<>(object.propertyNames());
	}

}
