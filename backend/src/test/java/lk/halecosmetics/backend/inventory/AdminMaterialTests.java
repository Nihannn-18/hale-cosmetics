package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// The raw material master (A8): /api/v1/admin/materials. A material has a name, a unit, an optional supplier, a minimum (the low
// stock threshold) and an in-hand quantity that only purchases and adjustments change.
class AdminMaterialTests extends AdminInventoryTestBase {

	@Test
	void createsAMaterialWithNothingInHandAndSaysWhereItIs() throws Exception {
		Reply reply = postJson(MATERIALS, material("Zz Test Alpha arbutin", Map.of("unit", "g", "lowStockThreshold", "250")));

		assertThat(reply.status()).isEqualTo(201);
		JsonNode created = body(reply);
		assertThat(created.get("name").asString()).isEqualTo("Zz Test Alpha arbutin");
		assertThat(created.get("unit").asString()).isEqualTo("g");
		assertThat(created.get("lowStockThreshold").asString()).isEqualTo("250.000");
		assertThat(created.get("currentStock").asString()).isEqualTo("0.000");
		assertThat(created.get("active").asBoolean()).isTrue();
		assertThat(created.has("supplier")).isFalse();
		assertThat(reply.headers().firstValue("Location")).hasValue("http://localhost:" + port + MATERIALS + "/" + created.get("id").asLong());
	}

	@Test
	void aMaterialWithNothingInHandAndAMinimumAboveZeroIsAlreadyLow() throws Exception {
		JsonNode created = body(postJson(MATERIALS, material("Zz Test Fresh", Map.of("lowStockThreshold", "10"))));

		assertThat(created.get("low").asBoolean()).isTrue();
	}

	@Test
	void showsTheSupplierByIdAndName() throws Exception {
		long supplier = createSupplier("Zz Test Supplier");

		JsonNode created = body(postJson(MATERIALS, material("Zz Test With Supplier", Map.of("supplierId", supplier))));

		assertThat(created.get("supplier").get("id").asLong()).isEqualTo(supplier);
		assertThat(created.get("supplier").get("name").asString()).isEqualTo("Zz Test Supplier");
	}

	@Test
	void aSupplierThatDoesNotExistIsRefusedOnTheSupplierField() throws Exception {
		Reply reply = postJson(MATERIALS, material("Zz Test Bad Supplier", Map.of("supplierId", 999999999)));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(names(body(reply).get("fieldErrors"))).contains("supplierId");
	}

	@Test
	void everyKnownUnitIsAcceptedAndAnyOtherIsRefused() throws Exception {
		for (String unit : List.of("g", "kg", "ml", "l", "units")) {
			assertThat(postJson(MATERIALS, material("Zz Test Unit " + unit, Map.of("unit", unit))).status()).as(unit).isEqualTo(201);
		}

		Reply pcs = postJson(MATERIALS, material("Zz Test Unit pcs", Map.of("unit", "pcs")));
		Reply missing = postJson(MATERIALS, Map.of("name", "Zz Test No Unit", "lowStockThreshold", "1", "active", true));

		assertThat(pcs.status()).isEqualTo(400);
		assertThat(missing.status()).isEqualTo(400);
		assertThat(names(body(missing).get("fieldErrors"))).contains("unit");
	}

	@Test
	void theMinimumIsNotNegativeAndHasAtMostThreeDecimals() throws Exception {
		Reply negative = postJson(MATERIALS, material("Zz Test Negative", Map.of("lowStockThreshold", "-1")));
		Reply precise = postJson(MATERIALS, material("Zz Test Precise", Map.of("lowStockThreshold", "1.2345")));
		Reply zero = postJson(MATERIALS, material("Zz Test Zero", Map.of("lowStockThreshold", "0")));
		Reply huge = postJson(MATERIALS, material("Zz Test Huge", Map.of("lowStockThreshold", "1000000000")));

		assertThat(negative.status()).isEqualTo(400);
		assertThat(names(body(negative).get("fieldErrors"))).contains("lowStockThreshold");
		assertThat(precise.status()).isEqualTo(400);
		assertThat(zero.status()).isEqualTo(201);
		assertThat(huge.status()).isEqualTo(400);
	}

	@Test
	void aBlankOrTooLongNameOrAMissingActiveFlagIsRefusedWithEachField() throws Exception {
		Reply blank = postJson(MATERIALS, material("   ", Map.of()));
		Reply longName = postJson(MATERIALS, material("Zz Test " + "x".repeat(150), Map.of()));
		Reply all = postJson(MATERIALS, Map.of());

		assertThat(blank.status()).isEqualTo(400);
		assertThat(names(body(blank).get("fieldErrors"))).contains("name");
		assertThat(longName.status()).isEqualTo(400);
		assertThat(all.status()).isEqualTo(400);
		String fields = names(body(all).get("fieldErrors"));
		assertThat(fields).contains("name").contains("unit").contains("lowStockThreshold").contains("active");
	}

	@Test
	void aNameThatExistsIsRefusedIgnoringCase() throws Exception {
		createMaterial("Zz Test Shea butter", Map.of());

		Reply again = postJson(MATERIALS, material("zz test SHEA BUTTER", Map.of()));

		assertThat(again.status()).isEqualTo(409);
		assertThat(body(again).get("code").asString()).isEqualTo("MATERIAL_EXISTS");
	}

	@Test
	void whatIsTypedIsTrimmed() throws Exception {
		JsonNode created = body(postJson(MATERIALS, material("  Zz Test Trimmed  ", Map.of())));

		assertThat(created.get("name").asString()).isEqualTo("Zz Test Trimmed");
	}

	@Test
	void listsEveryMaterialByNameIgnoringCaseWithTheInactiveOnesToo() throws Exception {
		createMaterial("Zz Test b second", Map.of());
		createMaterial("Zz Test C third", Map.of("active", false));
		createMaterial("Zz Test A first", Map.of());

		JsonNode all = body(ownerGet(MATERIALS));

		assertThat(namesIn(all).stream().filter(name -> name.startsWith("Zz Test")).toList())
				.containsExactly("Zz Test A first", "Zz Test b second", "Zz Test C third");
		JsonNode third = null;
		for (JsonNode item : all) {
			if (item.get("name").asString().equals("Zz Test C third")) {
				third = item;
			}
		}
		assertThat(third.get("active").asBoolean()).isFalse();
	}

	@Test
	void aMaterialHasExactlyTheFieldsThePageNeeds() throws Exception {
		long id = createMaterial("Zz Test Fields", Map.of("supplierId", createSupplier("Zz Test Fields Supplier")));

		JsonNode material = body(ownerGet(MATERIALS + "/" + id));

		List<String> keys = new java.util.ArrayList<>();
		material.propertyNames().forEach(keys::add);
		assertThat(keys).containsExactlyInAnyOrder("id", "name", "unit", "supplier", "lowStockThreshold", "currentStock", "active", "low");
	}

	@Test
	void updatesAMaterialButNeverItsStock() throws Exception {
		long id = createMaterial("Zz Test Edit", Map.of());
		jdbc.update("UPDATE raw_materials SET current_stock = 120 WHERE id = ?", id);
		long supplier = createSupplier("Zz Test Edit Supplier");

		Reply edited = putJson(MATERIALS + "/" + id, material("Zz Test Edited", Map.of("unit", "kg", "lowStockThreshold", "5", "supplierId", supplier, "active", false, "currentStock", "99999")));

		assertThat(edited.status()).isEqualTo(200);
		JsonNode updated = body(edited);
		assertThat(updated.get("name").asString()).isEqualTo("Zz Test Edited");
		assertThat(updated.get("unit").asString()).isEqualTo("kg");
		assertThat(updated.get("lowStockThreshold").asString()).isEqualTo("5.000");
		assertThat(updated.get("supplier").get("id").asLong()).isEqualTo(supplier);
		assertThat(updated.get("active").asBoolean()).isFalse();
		assertThat(updated.get("currentStock").asString()).isEqualTo("120.000");
		assertThat(jdbc.queryForObject("SELECT current_stock FROM raw_materials WHERE id = ?", java.math.BigDecimal.class, id)).isEqualByComparingTo("120");
	}

	@Test
	void anEditCanTakeTheSupplierAway() throws Exception {
		long id = createMaterial("Zz Test Unsupplied", Map.of("supplierId", createSupplier("Zz Test Leaving")));

		JsonNode updated = body(putJson(MATERIALS + "/" + id, material("Zz Test Unsupplied", Map.of())));

		assertThat(updated.has("supplier")).isFalse();
	}

	@Test
	void anEditCannotTakeAnotherMaterialsName() throws Exception {
		long id = createMaterial("Zz Test One", Map.of());
		createMaterial("Zz Test Two", Map.of());

		Reply clash = putJson(MATERIALS + "/" + id, material("zz test two", Map.of()));
		Reply same = putJson(MATERIALS + "/" + id, material("Zz Test One", Map.of()));

		assertThat(clash.status()).isEqualTo(409);
		assertThat(body(clash).get("code").asString()).isEqualTo("MATERIAL_EXISTS");
		assertThat(same.status()).isEqualTo(200);
	}

	// The name check before the save cannot see a request that is still in flight, so two creates with one name can both get past
	// it. The unique index then refuses the second, and that must still be the 409 the owner is told, not a server error.
	@Test
	void sameNameCreatedAtTheSameTimeLeavesOneMaterialAndTheRestAre409() throws Exception {
		for (int round = 0; round < 3; round++) {
			String name = "Zz Test Race " + round;
			List<Callable<Reply>> calls = new ArrayList<>();
			for (int i = 0; i < 6; i++) {
				calls.add(() -> postJson(MATERIALS, material(name, Map.of())));
			}

			List<Integer> statuses = atTheSameTime(calls).stream().map(Reply::status).toList();

			assertThat(statuses.stream().filter(status -> status == 201).count()).as("round %d: %s", round, statuses).isEqualTo(1);
			assertThat(statuses.stream().filter(status -> status == 409).count()).as("round %d: %s", round, statuses).isEqualTo(5);
			assertThat(jdbc.queryForObject("SELECT count(*) FROM raw_materials WHERE lower(name) = lower(?)", Integer.class, name)).isEqualTo(1);
		}
	}

	@Test
	void aMaterialThatDoesNotExistIs404AndAnIdThatIsNotANumberIs400() throws Exception {
		assertThat(ownerGet(MATERIALS + "/999999999").status()).isEqualTo(404);
		assertThat(putJson(MATERIALS + "/999999999", material("Zz Test Nobody", Map.of())).status()).isEqualTo(404);
		assertThat(ownerGet(MATERIALS + "/abc").status()).isEqualTo(400);
	}

	@Test
	void thereIsNoWayToDeleteAMaterialOrTakeItsStockThroughTheMaterialEndpoints() throws Exception {
		long id = createMaterial("Zz Test Keep", Map.of());

		assertThat(http.delete(MATERIALS + "/" + id, owner.headers()).status()).isIn(404, 405);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM raw_materials WHERE id = ?", Integer.class, id)).isEqualTo(1);
	}
}
