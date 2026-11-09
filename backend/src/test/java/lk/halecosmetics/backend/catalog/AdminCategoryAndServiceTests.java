package lk.halecosmetics.backend.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

class AdminCategoryAndServiceTests extends AdminCatalogueTestBase {

	// ---- categories ----

	@Test
	void categoriesAreListedInTheirOrder() throws Exception {
		Reply reply = adminGet("/api/v1/admin/categories");

		assertThat(reply.status()).isEqualTo(200);
		JsonNode categories = body(reply);
		assertThat(categories.get(0).get("name").asString()).isEqualTo("Serums");
		assertThat(categories.get(0).get("sortOrder").asInt()).isEqualTo(1);
	}

	@Test
	void createsACategoryThatShowsInTheShop() throws Exception {
		Reply reply = postJson("/api/v1/admin/categories", Map.of("name", "Zz Test Category", "sortOrder", 99));

		assertThat(reply.status()).isEqualTo(201);
		assertThat(body(reply).get("name").asString()).isEqualTo("Zz Test Category");
		assertThat(body(reply).get("sortOrder").asInt()).isEqualTo(99);
		assertThat(http.get("/api/v1/categories").body()).contains("Zz Test Category");
	}

	@Test
	void aCategoryWithoutAnOrderGoesLast() throws Exception {
		JsonNode created = body(postJson("/api/v1/admin/categories", Map.of("name", "Zz Test Last")));

		JsonNode all = body(adminGet("/api/v1/admin/categories"));

		assertThat(created.get("sortOrder").asInt()).isGreaterThan(7);
		assertThat(all.get(all.size() - 1).get("name").asString()).isEqualTo("Zz Test Last");
	}

	@Test
	void aCategoryNameThatExistsIsRefusedIgnoringCase() throws Exception {
		postJson("/api/v1/admin/categories", Map.of("name", "Zz Test Dup"));

		Reply again = postJson("/api/v1/admin/categories", Map.of("name", "  ZZ TEST DUP "));

		assertThat(again.status()).isEqualTo(409);
		assertThat(body(again).get("code").asString()).isEqualTo("CATEGORY_EXISTS");
	}

	@Test
	void aBlankOrNegativeCategoryIsRefused() throws Exception {
		Reply blank = postJson("/api/v1/admin/categories", Map.of("name", "  "));
		Reply negative = postJson("/api/v1/admin/categories", Map.of("name", "Zz Test Neg", "sortOrder", -1));

		assertThat(blank.status()).isEqualTo(400);
		assertThat(names(body(blank).get("fieldErrors"))).contains("name");
		assertThat(negative.status()).isEqualTo(400);
		assertThat(names(body(negative).get("fieldErrors"))).contains("sortOrder");
	}

	@Test
	void renamesAndReordersACategoryButNotToAnotherOnesName() throws Exception {
		long id = body(postJson("/api/v1/admin/categories", Map.of("name", "Zz Test Old"))).get("id").asLong();

		Reply renamed = putJson("/api/v1/admin/categories/" + id, Map.of("name", "Zz Test New", "sortOrder", 50));
		Reply clash = putJson("/api/v1/admin/categories/" + id, Map.of("name", "serums", "sortOrder", 50));
		Reply sameNameKept = putJson("/api/v1/admin/categories/" + id, Map.of("name", "Zz Test New", "sortOrder", 51));

		assertThat(renamed.status()).isEqualTo(200);
		assertThat(body(renamed).get("name").asString()).isEqualTo("Zz Test New");
		assertThat(clash.status()).isEqualTo(409);
		assertThat(sameNameKept.status()).isEqualTo(200);
		assertThat(putJson("/api/v1/admin/categories/999999", Map.of("name", "Zz Test X", "sortOrder", 1)).status()).isEqualTo(404);
	}

	// ---- services ----

	private Map<String, Object> service(String name, Map<String, Object> overrides) {
		java.util.LinkedHashMap<String, Object> request = new java.util.LinkedHashMap<>(Map.of(
				"name", name, "description", "A test treatment.", "price", "7500.00", "durationMinutes", 45,
				"kind", "TREATMENT", "active", true));
		request.putAll(overrides);
		return request;
	}

	private long createService(String name, Map<String, Object> overrides) throws Exception {
		return body(postJson("/api/v1/admin/services", service(name, overrides))).get("id").asLong();
	}

	@Test
	void createsAServiceThatShowsOnTheTreatmentsPage() throws Exception {
		Reply reply = postJson("/api/v1/admin/services", service("Zz Test Facial", Map.of()));

		assertThat(reply.status()).isEqualTo(201);
		JsonNode created = body(reply);
		assertThat(created.get("price").asString()).isEqualTo("7500.00");
		assertThat(created.get("durationMinutes").asInt()).isEqualTo(45);
		assertThat(created.get("kind").asString()).isEqualTo("TREATMENT");
		assertThat(created.get("active").asBoolean()).isTrue();
		assertThat(http.get("/api/v1/services?kind=TREATMENT").body()).contains("Zz Test Facial");
	}

	@Test
	void ownerSeesInactiveServicesAndTheShopDoesNot() throws Exception {
		long id = createService("Zz Test Paused", Map.of("active", false));

		assertThat(adminGet("/api/v1/admin/services").body()).contains("Zz Test Paused");
		assertThat(body(adminGet("/api/v1/admin/services/" + id)).get("active").asBoolean()).isFalse();
		assertThat(http.get("/api/v1/services").body()).doesNotContain("Zz Test Paused");
		assertThat(http.get("/api/v1/services/" + id).status()).isEqualTo(404);
	}

	@Test
	void everyServiceProblemIsReportedTogether() throws Exception {
		Reply reply = postJson("/api/v1/admin/services",
				service("", Map.of("price", "-5.00", "durationMinutes", 0)));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(names(body(reply).get("fieldErrors"))).contains("name").contains("price").contains("durationMinutes");
	}

	@Test
	void aServiceCannotBeLongerThanADayOrOfAnUnknownKind() throws Exception {
		assertThat(postJson("/api/v1/admin/services", service("Zz Test Long", Map.of("durationMinutes", 1441))).status())
				.isEqualTo(400);
		Reply kind = postJson("/api/v1/admin/services", service("Zz Test Kind", Map.of("kind", "MASSAGE")));
		assertThat(kind.status()).isEqualTo(400);
		assertThat(body(kind).get("code").asString()).isEqualTo("VALIDATION_FAILED");
	}

	@Test
	void putReplacesAServiceAndPatchSwitchesItOnAndOff() throws Exception {
		long id = createService("Zz Test Before", Map.of());

		Reply replaced = putJson("/api/v1/admin/services/" + id,
				service("Zz Test After", Map.of("price", "9000.00", "durationMinutes", 75, "kind", "CONSULTATION")));
		Reply off = patchJson("/api/v1/admin/services/" + id, Map.of("active", false));

		assertThat(replaced.status()).isEqualTo(200);
		assertThat(body(replaced).get("name").asString()).isEqualTo("Zz Test After");
		assertThat(body(replaced).get("kind").asString()).isEqualTo("CONSULTATION");
		assertThat(body(off).get("active").asBoolean()).isFalse();
		assertThat(http.get("/api/v1/services").body()).doesNotContain("Zz Test After");
		assertThat(patchJson("/api/v1/admin/services/" + id, Map.of()).status()).isEqualTo(400);
		assertThat(putJson("/api/v1/admin/services/999999", service("Zz Test Nothing", Map.of())).status()).isEqualTo(404);
		assertThat(patchJson("/api/v1/admin/services/999999", Map.of("active", true)).status()).isEqualTo(404);
	}

}
