package lk.halecosmetics.backend.catalog;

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

// Shared set-up for the owner's catalogue tests: a logged-in owner, small helpers, and a clean-up that removes what
// a test made. Test data is named "Zz Test ..." so the clean-up touches nothing else, and the shop's seeded
// catalogue (which other tests count) is left exactly as it was.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ImportTestcontainers(PostgresContainer.class)
abstract class AdminCatalogueTestBase {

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

	@AfterEach
	void removeWhatTheTestMade() {
		jdbc.update("DELETE FROM products WHERE name LIKE 'Zz Test%'");
		jdbc.update("DELETE FROM services WHERE name LIKE 'Zz Test%'");
		jdbc.update("DELETE FROM product_categories WHERE name LIKE 'Zz Test%'");
	}

	protected long seededCategoryId(String name) {
		return jdbc.queryForObject("SELECT id FROM product_categories WHERE name = ?", Long.class, name);
	}

	protected Reply postJson(String path, Object body) throws Exception {
		return http.post(path, json.writeValueAsString(body), owner.headers());
	}

	protected Reply putJson(String path, Object body) throws Exception {
		return http.put(path, json.writeValueAsString(body), owner.headers());
	}

	protected Reply patchJson(String path, Object body) throws Exception {
		return http.patch(path, json.writeValueAsString(body), owner.headers());
	}

	protected Reply adminGet(String path) throws Exception {
		return http.get(path, owner.headers());
	}

	protected JsonNode body(Reply reply) throws Exception {
		return json.readTree(reply.body());
	}

	protected static String names(JsonNode fieldErrors) {
		return fieldErrors.toString();
	}

	// A valid product request. Tests change one thing at a time with the overrides.
	protected Map<String, Object> product(String name, Map<String, Object> overrides) {
		java.util.LinkedHashMap<String, Object> request = new java.util.LinkedHashMap<>(Map.of(
				"categoryId", seededCategoryId("Serums"),
				"name", name,
				"description", "A test description.",
				"howToUse", "Use a little.",
				"sizeLabel", "15 ml",
				"packagingType", "DROPPER",
				"price", "2000.00",
				"inStock", true,
				"active", true));
		request.putAll(overrides);
		return request;
	}

	protected long createProduct(String name, Map<String, Object> overrides) throws Exception {
		Reply reply = postJson("/api/v1/admin/products", product(name, overrides));
		if (reply.status() != 201) {
			throw new IllegalStateException("Could not create the test product: " + reply.status() + " " + reply.body());
		}
		return body(reply).get("id").asLong();
	}

	protected List<String> namesIn(JsonNode page) {
		java.util.ArrayList<String> found = new java.util.ArrayList<>();
		page.get("items").forEach(item -> found.add(item.get("name").asString()));
		return found;
	}

}
