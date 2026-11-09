package lk.halecosmetics.backend.catalog;

import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.PostgresContainer;

// Public catalogue reads (docs/02-api-design.md section 3). Rows these tests add are rolled back.
@SpringBootTest
@AutoConfigureMockMvc
@ImportTestcontainers(PostgresContainer.class)
@Transactional
class CatalogueApiTests {

	@Autowired
	private MockMvc mockMvc;

	@Autowired
	private JdbcTemplate jdbc;

	private long categoryId(String name) {
		return jdbc.queryForObject("SELECT id FROM product_categories WHERE name = ?", Long.class, name);
	}

	private long productId(String name) {
		return jdbc.queryForObject("SELECT id FROM products WHERE name = ?", Long.class, name);
	}

	private long insertProduct(String name, String category, boolean active, boolean inStock) {
		return jdbc.queryForObject(
				"INSERT INTO products (category_id, name, price, active, in_stock) VALUES (?, ?, 100.00, ?, ?) RETURNING id",
				Long.class, categoryId(category), name, active, inStock);
	}

	private long insertService(String name, boolean active) {
		return jdbc.queryForObject(
				"INSERT INTO services (name, price, duration_minutes, active) VALUES (?, 100.00, 30, ?) RETURNING id",
				Long.class, name, active);
	}

	// ---------------------------------------------------------------- products: list

	@Test
	void listsActiveProductsInCategoryOrderInThePageEnvelope() throws Exception {
		mockMvc.perform(get("/api/v1/products"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.items", hasSize(15)))
				.andExpect(jsonPath("$.page").value(0))
				.andExpect(jsonPath("$.size").value(20))
				.andExpect(jsonPath("$.totalItems").value(15))
				.andExpect(jsonPath("$.totalPages").value(1))
				.andExpect(jsonPath("$.items[0].name").value("Alpha Arbutin Serum"))
				.andExpect(jsonPath("$.items[14].name").value("Stretch Mark Serum"));
	}

	@Test
	void eachProductHasTheDocumentedFieldsAndNothingElse() throws Exception {
		mockMvc.perform(get("/api/v1/products"))
				.andExpect(jsonPath("$.items[0]", hasKey("id")))
				.andExpect(jsonPath("$.items[0]", hasKey("name")))
				.andExpect(jsonPath("$.items[0]", hasKey("description")))
				.andExpect(jsonPath("$.items[0]", hasKey("howToUse")))
				.andExpect(jsonPath("$.items[0]", hasKey("sizeLabel")))
				.andExpect(jsonPath("$.items[0]", hasKey("price")))
				.andExpect(jsonPath("$.items[0]", hasKey("categoryId")))
				.andExpect(jsonPath("$.items[0]", hasKey("categoryName")))
				.andExpect(jsonPath("$.items[0]", hasKey("packagingType")))
				.andExpect(jsonPath("$.items[0]", hasKey("imageUrl")))
				.andExpect(jsonPath("$.items[0]", hasKey("imageAlt")))
				.andExpect(jsonPath("$.items[0]", hasKey("inStock")))
				.andExpect(jsonPath("$.items[0].length()").value(12));
	}

	@Test
	void moneyIsAStringWithTwoDecimals() throws Exception {
		mockMvc.perform(get("/api/v1/products"))
				.andExpect(jsonPath("$.items[0].price").value("2000.00"));
	}

	@Test
	void filtersByCategory() throws Exception {
		mockMvc.perform(get("/api/v1/products").param("category", String.valueOf(categoryId("Serums"))))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalItems").value(3))
				.andExpect(jsonPath("$.items[*].categoryName", hasItem("Serums")))
				.andExpect(jsonPath("$.items[*].categoryName", not(hasItem("Soaps"))));
	}

	@Test
	void searchesNamesIgnoringCase() throws Exception {
		mockMvc.perform(get("/api/v1/products").param("q", "SERUM"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalItems").value(6))
				.andExpect(jsonPath("$.items[*].name", hasItem("Minoxidil Serum")));
	}

	@Test
	void searchTreatsPercentAndUnderscoreAsPlainText() throws Exception {
		mockMvc.perform(get("/api/v1/products").param("q", "%"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.totalItems").value(0));
		mockMvc.perform(get("/api/v1/products").param("q", "_"))
				.andExpect(jsonPath("$.totalItems").value(0));
	}

	@Test
	void pagesThroughTheList() throws Exception {
		mockMvc.perform(get("/api/v1/products").param("size", "4").param("page", "1"))
				.andExpect(jsonPath("$.items", hasSize(4)))
				.andExpect(jsonPath("$.page").value(1))
				.andExpect(jsonPath("$.size").value(4))
				.andExpect(jsonPath("$.totalItems").value(15))
				.andExpect(jsonPath("$.totalPages").value(4));
		mockMvc.perform(get("/api/v1/products").param("size", "4").param("page", "3"))
				.andExpect(jsonPath("$.items", hasSize(3)));
	}

	@Test
	void sortsByPriceWhenAsked() throws Exception {
		mockMvc.perform(get("/api/v1/products").param("sort", "price,desc"))
				.andExpect(jsonPath("$.items[0].price").value("4500.00"))
				.andExpect(jsonPath("$.items[14].price").value("1000.00"));
	}

	@Test
	void hidesInactiveProductsEverywhere() throws Exception {
		long retired = insertProduct("Retired Serum", "Serums", false, true);

		mockMvc.perform(get("/api/v1/products"))
				.andExpect(jsonPath("$.totalItems").value(15))
				.andExpect(jsonPath("$.items[*].name", not(hasItem("Retired Serum"))));
		mockMvc.perform(get("/api/v1/products/" + retired))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("NOT_FOUND"));
	}

	@Test
	void showsOutOfStockProductsMarkedNotInStock() throws Exception {
		insertProduct("Sold Out Cream", "Whitening", true, false);

		mockMvc.perform(get("/api/v1/products").param("q", "Sold Out"))
				.andExpect(jsonPath("$.totalItems").value(1))
				.andExpect(jsonPath("$.items[0].inStock").value(false));
	}

	// ----------------------------------------------------------- products: one

	@Test
	void getsOneProductWithItsCategoryName() throws Exception {
		mockMvc.perform(get("/api/v1/products/" + productId("Alpha Arbutin Serum")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Alpha Arbutin Serum"))
				.andExpect(jsonPath("$.categoryName").value("Serums"))
				.andExpect(jsonPath("$.packagingType").value("DROPPER"))
				.andExpect(jsonPath("$.sizeLabel").value("15 ml"))
				.andExpect(jsonPath("$.price").value("2000.00"))
				.andExpect(jsonPath("$.inStock").value(true))
				.andExpect(jsonPath("$.imageUrl").value(nullValue()))
				.andExpect(jsonPath("$.imageAlt").value(nullValue()));
	}

	@Test
	void unknownProductReturnsNotFoundInTheStandardErrorShape() throws Exception {
		mockMvc.perform(get("/api/v1/products/999999"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("NOT_FOUND"))
				.andExpect(jsonPath("$.message").isNotEmpty())
				.andExpect(jsonPath("$.fieldErrors", hasSize(0)));
	}

	// ---------------------------------------------------------------- bad input

	@Test
	void badPagingAndFilterValuesReturnValidationErrorsNamingTheField() throws Exception {
		mockMvc.perform(get("/api/v1/products").param("size", "1000"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.code").value("VALIDATION_FAILED"))
				.andExpect(jsonPath("$.fieldErrors[*].field", hasItem("size")));
		mockMvc.perform(get("/api/v1/products").param("page", "-1"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors[*].field", hasItem("page")));
		mockMvc.perform(get("/api/v1/products").param("category", "abc"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors[*].field", hasItem("category")));
		mockMvc.perform(get("/api/v1/products").param("sort", "password,asc"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors[*].field", hasItem("sort")));
	}

	// -------------------------------------------------------------- categories

	@Test
	void listsCategoriesInSortOrder() throws Exception {
		mockMvc.perform(get("/api/v1/categories"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(7)))
				.andExpect(jsonPath("$[0].name").value("Serums"))
				.andExpect(jsonPath("$[6].name").value("Body"))
				.andExpect(jsonPath("$[0]", hasKey("id")))
				.andExpect(jsonPath("$[0].length()").value(2));
	}

	// ---------------------------------------------------------------- services

	@Test
	void listsActiveServicesWithTheDocumentedFields() throws Exception {
		mockMvc.perform(get("/api/v1/services"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$", hasSize(4)))
				.andExpect(jsonPath("$[0].name").value("Consultation"))
				.andExpect(jsonPath("$[0].kind").value("CONSULTATION"))
				.andExpect(jsonPath("$[0].price").value("2500.00"))
				.andExpect(jsonPath("$[0].durationMinutes").value(30))
				.andExpect(jsonPath("$[0]", hasKey("id")))
				.andExpect(jsonPath("$[0]", hasKey("description")))
				.andExpect(jsonPath("$[0].length()").value(6));
	}

	@Test
	void filtersServicesByKind() throws Exception {
		mockMvc.perform(get("/api/v1/services").param("kind", "TREATMENT"))
				.andExpect(jsonPath("$", hasSize(3)))
				.andExpect(jsonPath("$[*].name", not(hasItem("Consultation"))));
		mockMvc.perform(get("/api/v1/services").param("kind", "CONSULTATION"))
				.andExpect(jsonPath("$", hasSize(1)))
				.andExpect(jsonPath("$[0].name").value("Consultation"));
		mockMvc.perform(get("/api/v1/services").param("kind", "FREE"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.fieldErrors[*].field", hasItem("kind")));
	}

	@Test
	void hidesInactiveServices() throws Exception {
		long retired = insertService("Retired Facial", false);

		mockMvc.perform(get("/api/v1/services"))
				.andExpect(jsonPath("$", hasSize(4)));
		mockMvc.perform(get("/api/v1/services/" + retired))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.code").value("NOT_FOUND"));
	}

	@Test
	void getsOneService() throws Exception {
		long id = jdbc.queryForObject("SELECT id FROM services WHERE name = 'Hydra Facial'", Long.class);

		mockMvc.perform(get("/api/v1/services/" + id))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("Hydra Facial"))
				.andExpect(jsonPath("$.price").value("15000.00"))
				.andExpect(jsonPath("$.durationMinutes").value(60))
				.andExpect(jsonPath("$.kind").value("TREATMENT"));
	}

	// ------------------------------------------------------------------ access

	@Test
	void opensOnlyTheReadsNotTheWrites() throws Exception {
		// A valid CSRF token is sent, so it is the missing login that stops the request.
		mockMvc.perform(post("/api/v1/products").with(csrf()))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("UNAUTHENTICATED"));
	}

}
