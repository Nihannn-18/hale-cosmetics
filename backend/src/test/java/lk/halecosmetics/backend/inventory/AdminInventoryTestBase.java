package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;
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

// Shared set-up for the inventory tests: a logged-in owner, small helpers, and a clean-up that removes what a test made. Test
// data is named "Zz Test ..." so the clean-up touches nothing else.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ImportTestcontainers(PostgresContainer.class)
public abstract class AdminInventoryTestBase {

	public static final String SUPPLIERS = "/api/v1/admin/suppliers";
	public static final String MATERIALS = "/api/v1/admin/materials";
	public static final String PURCHASES = "/api/v1/admin/purchases";
	public static final String ADJUSTMENTS = "/api/v1/admin/stock-adjustments";
	public static final String MOVEMENTS = "/api/v1/admin/stock-movements";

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

	// Movements and purchases point at materials, so they go first.
	@AfterEach
	protected void removeWhatTheTestMade() {
		String mine = "(SELECT id FROM raw_materials WHERE name LIKE 'Zz Test%')";
		jdbc.update("DELETE FROM stock_movements WHERE material_id IN " + mine);
		jdbc.update("DELETE FROM raw_material_purchases WHERE material_id IN " + mine);
		jdbc.update("DELETE FROM raw_materials WHERE name LIKE 'Zz Test%'");
		jdbc.update("DELETE FROM suppliers WHERE name LIKE 'Zz Test%'");
	}

	protected Reply postJson(String path, Object body) throws Exception {
		return http.post(path, json.writeValueAsString(body), owner.headers());
	}

	protected Reply putJson(String path, Object body) throws Exception {
		return http.put(path, json.writeValueAsString(body), owner.headers());
	}

	protected Reply ownerGet(String path) throws Exception {
		return http.get(path, owner.headers());
	}

	protected JsonNode body(Reply reply) throws Exception {
		return json.readTree(reply.body());
	}

	protected static String names(JsonNode fieldErrors) {
		return fieldErrors.toString();
	}

	// The names of the fields an error answer blames. names() above is the whole error as text, which also holds the messages
	// ("Enter the quantity." has the word quantity in it), so it cannot tell which field was blamed.
	protected static List<String> fieldsIn(JsonNode errorBody) {
		List<String> fields = new ArrayList<>();
		errorBody.get("fieldErrors").forEach(error -> fields.add(error.get("field").asString()));
		return fields;
	}

	protected List<String> namesIn(JsonNode array) {
		List<String> found = new ArrayList<>();
		array.forEach(item -> found.add(item.get("name").asString()));
		return found;
	}

	// A valid material request. Tests change one thing at a time with the overrides.
	protected Map<String, Object> material(String name, Map<String, Object> overrides) {
		Map<String, Object> request = new LinkedHashMap<>();
		request.put("name", name);
		request.put("unit", "g");
		request.put("lowStockThreshold", "250.000");
		request.put("active", true);
		request.putAll(overrides);
		return request;
	}

	protected long createSupplier(String name) throws Exception {
		Reply reply = postJson(SUPPLIERS, Map.of("name", name, "phone", "0112345678"));
		if (reply.status() != 201) {
			throw new IllegalStateException("Could not create the test supplier: " + reply.status() + " " + reply.body());
		}
		return body(reply).get("id").asLong();
	}

	protected long createMaterial(String name, Map<String, Object> overrides) throws Exception {
		Reply reply = postJson(MATERIALS, material(name, overrides));
		if (reply.status() != 201) {
			throw new IllegalStateException("Could not create the test material: " + reply.status() + " " + reply.body());
		}
		return body(reply).get("id").asLong();
	}

	// Rows written straight into the database, so a test can put stock where it needs it without going through the service.
	protected long insertMaterial(String name, String unit, String stock, String threshold, boolean active) {
		return jdbc.queryForObject("""
				INSERT INTO raw_materials (name, unit, current_stock, low_stock_threshold, active)
				VALUES (?, ?, ?::numeric, ?::numeric, ?) RETURNING id""", Long.class, name, unit, stock, threshold, active);
	}

	protected long insertPurchase(long materialId, String quantity, String unitCost, String totalCost) {
		return jdbc.queryForObject("""
				INSERT INTO raw_material_purchases (material_id, purchase_date, quantity, unit_cost, total_cost)
				VALUES (?, DATE '2026-11-05', ?::numeric, ?::numeric, ?::numeric) RETURNING id""", Long.class,
				materialId, quantity, unitCost, totalCost);
	}

	// --- purchases, adjustments and the quantity in hand -------------------------------------------------------------------

	// A valid purchase request for a material. Tests change one thing at a time with the overrides.
	protected Map<String, Object> purchase(long materialId, Map<String, Object> overrides) {
		Map<String, Object> request = new LinkedHashMap<>();
		request.put("materialId", materialId);
		request.put("purchaseDate", "2026-11-05");
		request.put("quantity", "2000.000");
		request.put("totalCost", "3000.00");
		request.putAll(overrides);
		return request;
	}

	protected Reply buy(long materialId, Map<String, Object> overrides) throws Exception {
		return postJson(PURCHASES, purchase(materialId, overrides));
	}

	protected Reply adjust(long materialId, String quantityChange, String reason) throws Exception {
		return postJson(ADJUSTMENTS, Map.of("materialId", materialId, "quantityChange", quantityChange, "reason", reason));
	}

	protected BigDecimal stockOf(long materialId) {
		return jdbc.queryForObject("SELECT current_stock FROM raw_materials WHERE id = ?", BigDecimal.class, materialId);
	}

	protected int movementCount(long materialId) {
		return jdbc.queryForObject("SELECT count(*) FROM stock_movements WHERE material_id = ?", Integer.class, materialId);
	}

	protected int purchaseCount(long materialId) {
		return jdbc.queryForObject("SELECT count(*) FROM raw_material_purchases WHERE material_id = ?", Integer.class, materialId);
	}

	// createdAt comes from the database's own clock, so it is only there if the service read the row back after writing it. Having
	// the key is not enough (a missing value is still a key); it has to be a real time, close to now.
	protected void assertStampedJustNow(JsonNode created) {
		JsonNode stamp = created.get("createdAt");
		org.assertj.core.api.Assertions.assertThat(stamp.isString()).as("createdAt is a time: %s", stamp).isTrue();
		java.time.Instant at = java.time.OffsetDateTime.parse(stamp.asString()).toInstant();
		org.assertj.core.api.Assertions.assertThat(at).isBetween(java.time.Instant.now().minusSeconds(120), java.time.Instant.now().plusSeconds(120));
	}

	// The invariant of docs/03 (section 4.5): a material's quantity in hand is the sum of its movements. Checked for every
	// material in the database, so a test cannot pass while another material is wrong.
	protected void assertStockEqualsTheSumOfTheMovements() {
		List<String> wrong = jdbc.queryForList("""
				SELECT m.name FROM raw_materials m
				WHERE m.current_stock <> COALESCE((SELECT SUM(s.quantity_change) FROM stock_movements s WHERE s.material_id = m.id), 0)""",
				String.class);
		org.assertj.core.api.Assertions.assertThat(wrong).as("materials whose stock is not the sum of their movements").isEmpty();
	}

	// Fires every call at the same moment, from different threads, and gives back what each returned.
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
}
