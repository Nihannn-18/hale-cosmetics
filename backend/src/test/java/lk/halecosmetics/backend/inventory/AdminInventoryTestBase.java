package lk.halecosmetics.backend.inventory;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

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
abstract class AdminInventoryTestBase {

	static final String SUPPLIERS = "/api/v1/admin/suppliers";
	static final String MATERIALS = "/api/v1/admin/materials";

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
	void ownerIsLoggedIn() throws Exception {
		http = new TestHttp(port);
		owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);
	}

	// Movements and purchases point at materials, so they go first.
	@AfterEach
	void removeWhatTheTestMade() {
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
}
