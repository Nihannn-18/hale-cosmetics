package lk.halecosmetics.backend.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import lk.halecosmetics.backend.PostgresContainer;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

// The API's OpenAPI description (GET /v3/api-docs), switched on for development and staging with OPENAPI_ENABLED=true. It is
// written from the controllers, so it cannot drift from the code; these tests check what a reader of it is promised: that it
// describes the whole /api/v1 API and nothing else, that the owner's and the customer's endpoints say they need a login,
// that money is a string as the API really sends it, and that it never mentions profit (rule R6).
@SpringBootTest
@AutoConfigureMockMvc
@ImportTestcontainers(PostgresContainer.class)
@TestPropertySource(properties = "OPENAPI_ENABLED=true")
class OpenApiDocsTests {

	@Autowired
	private MockMvc mockMvc;

	// The description as springdoc builds it from the controllers (it keeps its own copy, so asking again is cheap). Unchecked, so
	// the tests can use it inside lambdas.
	private JsonNode docs() {
		try {
			String body = mockMvc.perform(get("/v3/api-docs")).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
			return new ObjectMapper().readTree(body);
		} catch (Exception exception) {
			throw new IllegalStateException("Could not read /v3/api-docs", exception);
		}
	}

	private List<String> paths() {
		List<String> paths = new ArrayList<>();
		Iterator<String> names = docs().get("paths").propertyNames().iterator();
		names.forEachRemaining(paths::add);
		return paths;
	}

	@Test
	void aGuestCanReadTheDescriptionOfTheApi() throws Exception {
		mockMvc.perform(get("/v3/api-docs")).andExpect(status().isOk());
		assertThat(docs().get("openapi").asString()).startsWith("3.");
	}

	@Test
	void itIsNamedAndSaysWhatTheApiIs() throws Exception {
		assertThat(docs().get("info").get("title").asString()).isEqualTo("HALE Cosmetics API");
		assertThat(docs().get("info").get("description").asString()).contains("/api/v1").contains("OWNER");
	}

	@Test
	void itDescribesTheEndpointsOfEveryAreaOfTheApi() throws Exception {
		assertThat(paths()).contains(
				"/api/v1/products", "/api/v1/services", "/api/v1/business",
				"/api/v1/orders", "/api/v1/orders/quote", "/api/v1/appointments/consultation", "/api/v1/appointments/treatment",
				"/api/v1/auth/login", "/api/v1/me/eligibility",
				"/api/v1/admin/orders", "/api/v1/admin/appointments", "/api/v1/admin/materials", "/api/v1/admin/invoices",
				"/api/v1/admin/customers", "/api/v1/admin/summary");
	}

	@Test
	void itDescribesOnlyTheApi_notTheActuatorOrAnythingElse() throws Exception {
		assertThat(paths()).isNotEmpty().allMatch(path -> path.startsWith("/api/v1/"));
	}

	@Test
	void everyOwnerEndpointSaysItNeedsTheLoginCookie() throws Exception {
		List<String> owner = paths().stream().filter(path -> path.startsWith("/api/v1/admin/")).toList();
		assertThat(owner).isNotEmpty();
		for (String path : owner) {
			docs().get("paths").get(path).propertyNames().forEach(method -> {
				JsonNode security = docs().get("paths").get(path).get(method).get("security");
				assertThat(security).as(method + " " + path).isNotNull();
				assertThat(security.toString()).as(method + " " + path).contains("cookieAuth");
			});
		}
	}

	@Test
	void everyCustomerEndpointSaysItNeedsTheLoginCookie() throws Exception {
		List<String> customer = paths().stream().filter(path -> path.startsWith("/api/v1/me/")).toList();
		assertThat(customer).isNotEmpty();
		for (String path : customer) {
			docs().get("paths").get(path).propertyNames().forEach(method ->
					assertThat(docs().get("paths").get(path).get(method).get("security").toString()).as(path).contains("cookieAuth"));
		}
	}

	@Test
	void theTreatmentRequestAndTheOwnAccountCheckAlsoSayTheyNeedTheLogin() throws Exception {
		for (String path : List.of("/api/v1/appointments/treatment", "/api/v1/auth/me")) {
			docs().get("paths").get(path).propertyNames().forEach(method ->
					assertThat(docs().get("paths").get(path).get(method).get("security").toString()).as(method + " " + path).contains("cookieAuth"));
		}
	}

	@Test
	void thePublicEndpointsDoNotAskForALogin() throws Exception {
		for (String path : List.of("/api/v1/products", "/api/v1/services", "/api/v1/business", "/api/v1/orders/quote")) {
			docs().get("paths").get(path).propertyNames().forEach(method ->
					assertThat(docs().get("paths").get(path).get(method).get("security")).as(method + " " + path).isNull());
		}
	}

	@Test
	void theLoginCookieIsDescribedAsAnApiKeyInACookie() throws Exception {
		JsonNode scheme = docs().get("components").get("securitySchemes").get("cookieAuth");
		assertThat(scheme).isNotNull();
		assertThat(scheme.get("type").asString()).isEqualTo("apiKey");
		assertThat(scheme.get("in").asString()).isEqualTo("cookie");
	}

	@Test
	void moneyIsDescribedAsTheStringTheApiReallySends() throws Exception {
		JsonNode price = docs().get("components").get("schemas").get("ProductResponse").get("properties").get("price");
		assertThat(price.get("type").asString()).isEqualTo("string");
		assertThat(price.get("example").asString()).isEqualTo("2000.00");
	}

	@Test
	void everyMoneyFieldIsAString() throws Exception {
		List<String> numbers = new ArrayList<>();
		docs().get("components").get("schemas").propertyNames().forEach(schema -> {
			JsonNode properties = docs().get("components").get("schemas").get(schema).get("properties");
			if (properties == null) {
				return;
			}
			properties.propertyNames().forEach(name -> {
				boolean moneyName = List.of("price", "total", "subtotal", "discount", "amount", "unitPrice", "lineTotal", "deliveryFee",
						"balance", "amountPaid", "amountOutstanding", "totalCost", "unitCost").contains(name);
				if (moneyName && "number".equals(properties.get(name).path("type").asString(""))) {
					numbers.add(schema + "." + name);
				}
			});
		});
		assertThat(numbers).as("money fields described as numbers").isEmpty();
	}

	@Test
	void itNeverMentionsProfit_rule_R6() throws Exception {
		assertThat(docs().toString().toLowerCase()).doesNotContain("profit");
	}

	@Test
	void theSwaggerPageThatReadsItIsServedToo() throws Exception {
		mockMvc.perform(get("/swagger-ui.html")).andExpect(status().is3xxRedirection());
	}

}
