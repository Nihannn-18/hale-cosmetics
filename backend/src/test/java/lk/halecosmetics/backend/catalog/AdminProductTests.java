package lk.halecosmetics.backend.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

class AdminProductTests extends AdminCatalogueTestBase {

	@Test
	void createsAProductAndAnswers201WithItsAddress() throws Exception {
		Reply reply = postJson("/api/v1/admin/products", product("Zz Test Serum", Map.of()));

		assertThat(reply.status()).isEqualTo(201);
		JsonNode created = body(reply);
		assertThat(reply.headers().firstValue("Location")).hasValue("http://localhost:" + port + "/api/v1/admin/products/" + created.get("id").asLong());
		assertThat(created.get("name").asString()).isEqualTo("Zz Test Serum");
		assertThat(created.get("price").asString()).isEqualTo("2000.00");
		assertThat(created.get("categoryName").asString()).isEqualTo("Serums");
		assertThat(created.get("packagingType").asString()).isEqualTo("DROPPER");
		assertThat(created.get("active").asBoolean()).isTrue();
		assertThat(created.get("inStock").asBoolean()).isTrue();
		assertThat(created.get("imageUrl").isNull()).isTrue();
	}

	@Test
	void aNewActiveProductShowsInTheShopStraightAway() throws Exception {
		long id = createProduct("Zz Test Visible", Map.of());

		Reply publicDetail = http.get("/api/v1/products/" + id);
		Reply publicList = http.get("/api/v1/products?q=Zz+Test+Visible");

		assertThat(publicDetail.status()).isEqualTo(200);
		assertThat(namesIn(body(publicList))).containsExactly("Zz Test Visible");
	}

	@Test
	void anInactiveProductIsHiddenFromTheShopButStillThereForTheOwner() throws Exception {
		long id = createProduct("Zz Test Hidden", Map.of("active", false));

		assertThat(http.get("/api/v1/products/" + id).status()).isEqualTo(404);
		assertThat(namesIn(body(http.get("/api/v1/products?q=Zz+Test+Hidden")))).isEmpty();
		Reply ownerView = adminGet("/api/v1/admin/products/" + id);
		assertThat(ownerView.status()).isEqualTo(200);
		assertThat(body(ownerView).get("active").asBoolean()).isFalse();
	}

	@Test
	void theOwnersListIncludesInactiveProductsAndCanFilterOnThem() throws Exception {
		createProduct("Zz Test Active One", Map.of());
		createProduct("Zz Test Inactive One", Map.of("active", false));

		JsonNode all = body(adminGet("/api/v1/admin/products?size=100"));
		JsonNode inactiveOnly = body(adminGet("/api/v1/admin/products?active=false&size=100"));
		JsonNode activeOnly = body(adminGet("/api/v1/admin/products?active=true&size=100"));

		assertThat(namesIn(all)).contains("Zz Test Active One", "Zz Test Inactive One");
		assertThat(namesIn(inactiveOnly)).contains("Zz Test Inactive One").doesNotContain("Zz Test Active One");
		assertThat(namesIn(activeOnly)).contains("Zz Test Active One").doesNotContain("Zz Test Inactive One");
		assertThat(all.has("totalItems")).isTrue();
	}

	@Test
	void theOwnersListIsPaged() throws Exception {
		JsonNode page = body(adminGet("/api/v1/admin/products?page=0&size=2"));

		assertThat(page.get("items")).hasSize(2);
		assertThat(page.get("size").asInt()).isEqualTo(2);
		assertThat(page.get("totalItems").asInt()).isGreaterThanOrEqualTo(15);
		assertThat(adminGet("/api/v1/admin/products?size=101").status()).isEqualTo(400);
	}

	@Test
	void optionalTextIsTrimmedAndBlankMeansNotSet() throws Exception {
		long id = createProduct("  Zz Test Trim  ", Map.of("description", "   ", "howToUse", "", "sizeLabel", "  50 g "));

		JsonNode product = body(adminGet("/api/v1/admin/products/" + id));

		assertThat(product.get("name").asString()).isEqualTo("Zz Test Trim");
		assertThat(product.get("description").isNull()).isTrue();
		assertThat(product.get("howToUse").isNull()).isTrue();
		assertThat(product.get("sizeLabel").asString()).isEqualTo("50 g");
	}

	@Test
	void everyProblemIsReportedTogetherNextToItsField() throws Exception {
		Reply reply = postJson("/api/v1/admin/products",
				product("", Map.of("price", "-1.00", "categoryId", 999999, "sizeLabel", "x".repeat(51))));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
		assertThat(names(body(reply).get("fieldErrors"))).contains("name").contains("price").contains("sizeLabel");
	}

	@Test
	void aPriceWithMoreThanTwoDecimalsIsRefusedRatherThanRounded() throws Exception {
		Reply reply = postJson("/api/v1/admin/products", product("Zz Test Price", Map.of("price", "19.999")));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(names(body(reply).get("fieldErrors"))).contains("price");
	}

	@Test
	void aCategoryThatDoesNotExistIsRefusedOnTheCategoryField() throws Exception {
		Reply reply = postJson("/api/v1/admin/products", product("Zz Test Category", Map.of("categoryId", 999999)));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(names(body(reply).get("fieldErrors"))).contains("categoryId");
	}

	@Test
	void aMissingFlagOrPackagingTypeIsRefused() throws Exception {
		Reply reply = postJson("/api/v1/admin/products", Map.of("categoryId", seededCategoryId("Serums"),
				"name", "Zz Test Missing", "price", "10.00"));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(names(body(reply).get("fieldErrors"))).contains("packagingType").contains("inStock").contains("active");
	}

	@Test
	void anUnknownPackagingTypeIsRefused() throws Exception {
		Reply reply = postJson("/api/v1/admin/products", product("Zz Test Packaging", Map.of("packagingType", "BOX")));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
	}

	@Test
	void putReplacesTheFields() throws Exception {
		long id = createProduct("Zz Test Before", Map.of());

		Reply reply = putJson("/api/v1/admin/products/" + id, product("Zz Test After",
				Map.of("categoryId", seededCategoryId("Hair"), "price", "1250.50", "packagingType", "OIL_BOTTLE",
						"inStock", false, "active", false, "description", "New text.")));

		assertThat(reply.status()).isEqualTo(200);
		JsonNode updated = body(reply);
		assertThat(updated.get("id").asLong()).isEqualTo(id);
		assertThat(updated.get("name").asString()).isEqualTo("Zz Test After");
		assertThat(updated.get("categoryName").asString()).isEqualTo("Hair");
		assertThat(updated.get("price").asString()).isEqualTo("1250.50");
		assertThat(updated.get("packagingType").asString()).isEqualTo("OIL_BOTTLE");
		assertThat(updated.get("inStock").asBoolean()).isFalse();
		assertThat(updated.get("active").asBoolean()).isFalse();
		assertThat(body(adminGet("/api/v1/admin/products/" + id)).get("name").asString()).isEqualTo("Zz Test After");
	}

	@Test
	void putOnAnUnknownProductIs404() throws Exception {
		Reply reply = putJson("/api/v1/admin/products/999999", product("Zz Test Nothing", Map.of()));

		assertThat(reply.status()).isEqualTo(404);
		assertThat(body(reply).get("code").asString()).isEqualTo("NOT_FOUND");
	}

	@Test
	void patchSwitchesActiveAndInStockOnTheirOwn() throws Exception {
		long id = createProduct("Zz Test Switch", Map.of());

		JsonNode afterActive = body(patchJson("/api/v1/admin/products/" + id, Map.of("active", false)));
		assertThat(afterActive.get("active").asBoolean()).isFalse();
		assertThat(afterActive.get("inStock").asBoolean()).isTrue();

		JsonNode afterStock = body(patchJson("/api/v1/admin/products/" + id, Map.of("inStock", false)));
		assertThat(afterStock.get("active").asBoolean()).isFalse();
		assertThat(afterStock.get("inStock").asBoolean()).isFalse();

		JsonNode both = body(patchJson("/api/v1/admin/products/" + id, Map.of("active", true, "inStock", true)));
		assertThat(both.get("active").asBoolean()).isTrue();
		assertThat(both.get("inStock").asBoolean()).isTrue();
	}

	@Test
	void patchWithNothingToChangeIsRefused() throws Exception {
		long id = createProduct("Zz Test Empty Patch", Map.of());

		Reply reply = patchJson("/api/v1/admin/products/" + id, Map.of());

		assertThat(reply.status()).isEqualTo(400);
		assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
	}

	@Test
	void patchOnAnUnknownProductIs404() throws Exception {
		assertThat(patchJson("/api/v1/admin/products/999999", Map.of("active", false)).status()).isEqualTo(404);
	}

	@Test
	void aProductMadeOutOfStockStaysListedInTheShopMarkedOutOfStock() throws Exception {
		long id = createProduct("Zz Test Sold Out", Map.of());
		patchJson("/api/v1/admin/products/" + id, Map.of("inStock", false));

		JsonNode shopView = body(http.get("/api/v1/products/" + id));

		assertThat(shopView.get("inStock").asBoolean()).isFalse();
	}

}
