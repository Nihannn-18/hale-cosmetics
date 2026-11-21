package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

// GET /api/v1/admin/stock-movements (A10): the full movement history, newest first, in pages, optionally of one material. Every
// change to any material's stock is here, and only purchases and adjustments exist (rule R5).
class StockMovementHistoryTests extends AdminInventoryTestBase {

	private List<String> reasonsOrTypes(JsonNode page) {
		List<String> found = new ArrayList<>();
		page.get("items").forEach(item -> found.add(item.has("reason") ? item.get("reason").asString() : item.get("type").asString()));
		return found;
	}

	@Test
	void listsEveryChangeNewestFirstForAMaterial() throws Exception {
		long material = createMaterial("Zz Test History", Map.of("unit", "g"));
		adjust(material, "100", "Opening stock");
		buy(material, Map.of("quantity", "50", "totalCost", "75.00"));
		adjust(material, "-10", "Spillage during filling");

		JsonNode page = body(ownerGet(MOVEMENTS + "?material=" + material));

		assertThat(reasonsOrTypes(page)).containsExactly("Spillage during filling", "PURCHASE", "Opening stock");
		assertThat(page.get("totalItems").asInt()).isEqualTo(3);
	}

	@Test
	void aMovementHasExactlyTheFieldsThePageNeeds() throws Exception {
		long material = createMaterial("Zz Test Fields", Map.of("unit", "kg"));
		long purchase = body(buy(material, Map.of("quantity", "5", "totalCost", "50.00"))).get("id").asLong();
		adjust(material, "-1", "Spillage");

		JsonNode items = body(ownerGet(MOVEMENTS + "?material=" + material)).get("items");

		JsonNode adjustment = items.get(0);
		JsonNode purchased = items.get(1);
		List<String> adjustmentKeys = new ArrayList<>();
		adjustment.propertyNames().forEach(adjustmentKeys::add);
		assertThat(adjustmentKeys).containsExactlyInAnyOrder("id", "materialId", "material", "unit", "type", "quantityChange", "reason", "createdAt");
		List<String> purchaseKeys = new ArrayList<>();
		purchased.propertyNames().forEach(purchaseKeys::add);
		assertThat(purchaseKeys).containsExactlyInAnyOrder("id", "materialId", "material", "unit", "type", "quantityChange", "purchaseId", "createdAt");
		assertThat(purchased.get("purchaseId").asLong()).isEqualTo(purchase);
		assertThat(purchased.get("quantityChange").asString()).isEqualTo("5.000");
		assertThat(adjustment.get("quantityChange").asString()).isEqualTo("-1.000");
		assertThat(adjustment.get("unit").asString()).isEqualTo("kg");
	}

	@Test
	void withoutAMaterialItShowsEveryMaterialsMovementsNewestFirst() throws Exception {
		long first = createMaterial("Zz Test All A", Map.of());
		long second = createMaterial("Zz Test All B", Map.of());
		adjust(first, "1", "first change");
		adjust(second, "1", "second change");

		JsonNode page = body(ownerGet(MOVEMENTS + "?size=100"));

		List<String> mine = reasonsOrTypes(page).stream().filter(reason -> reason.endsWith(" change")).toList();
		assertThat(mine).containsExactly("second change", "first change");
	}

	@Test
	void filtersToOneMaterialAndLeavesTheOthersOut() throws Exception {
		long mine = createMaterial("Zz Test Filter mine", Map.of());
		long other = createMaterial("Zz Test Filter other", Map.of());
		adjust(mine, "3", "mine one");
		adjust(other, "5", "other one");
		adjust(mine, "2", "mine two");

		JsonNode page = body(ownerGet(MOVEMENTS + "?material=" + mine));

		assertThat(reasonsOrTypes(page)).containsExactly("mine two", "mine one");
		assertThat(page.get("totalItems").asInt()).isEqualTo(2);
		page.get("items").forEach(item -> assertThat(item.get("materialId").asLong()).isEqualTo(mine));
	}

	@Test
	void aMaterialWithNoMovementsHasAnEmptyPage() throws Exception {
		long material = createMaterial("Zz Test Quiet", Map.of());

		JsonNode page = body(ownerGet(MOVEMENTS + "?material=" + material));

		assertThat(page.get("items")).isEmpty();
		assertThat(page.get("totalItems").asInt()).isZero();
	}

	@Test
	void pagesRunNewestFirstAndTellHowManyThereAre() throws Exception {
		long material = createMaterial("Zz Test Pages", Map.of());
		for (int number = 1; number <= 5; number++) {
			adjust(material, "1", "change " + number);
		}

		JsonNode first = body(ownerGet(MOVEMENTS + "?material=" + material + "&size=2&page=0"));
		JsonNode last = body(ownerGet(MOVEMENTS + "?material=" + material + "&size=2&page=2"));

		assertThat(reasonsOrTypes(first)).containsExactly("change 5", "change 4");
		assertThat(first.get("totalItems").asInt()).isEqualTo(5);
		assertThat(first.get("totalPages").asInt()).isEqualTo(3);
		assertThat(reasonsOrTypes(last)).containsExactly("change 1");
	}

	@Test
	void withNoSizeAPageHoldsTwentyAndHasTheRestOnTheNext() throws Exception {
		long material = createMaterial("Zz Test Default size", Map.of());
		for (int number = 1; number <= 21; number++) {
			adjust(material, "1", "change " + number);
		}

		JsonNode first = body(ownerGet(MOVEMENTS + "?material=" + material));
		JsonNode second = body(ownerGet(MOVEMENTS + "?material=" + material + "&page=1"));

		assertThat(first.get("size").asInt()).isEqualTo(20);
		assertThat(first.get("items")).hasSize(20);
		assertThat(first.get("totalPages").asInt()).isEqualTo(2);
		assertThat(reasonsOrTypes(second)).containsExactly("change 1");
	}

	@Test
	void theSizeAndPageAreHeldToTheLimits() throws Exception {
		assertThat(ownerGet(MOVEMENTS + "?size=0").status()).isEqualTo(400);
		assertThat(ownerGet(MOVEMENTS + "?size=101").status()).isEqualTo(400);
		assertThat(ownerGet(MOVEMENTS + "?page=-1").status()).isEqualTo(400);
		assertThat(ownerGet(MOVEMENTS + "?size=100").status()).isEqualTo(200);
		assertThat(ownerGet(MOVEMENTS + "?material=abc").status()).isEqualTo(400);
	}

	@Test
	void onlyPurchasesAndAdjustmentsEverAppear() throws Exception {
		long material = createMaterial("Zz Test Kinds", Map.of());
		buy(material, Map.of());
		adjust(material, "-5", "Spillage");

		JsonNode page = body(ownerGet(MOVEMENTS + "?size=100"));

		for (JsonNode item : page.get("items")) {
			assertThat(item.get("type").asString()).isIn("PURCHASE", "ADJUSTMENT");
		}
	}

	@Test
	void aMovementIsNeverChangedOrRemovedByThePurchaseOrAdjustmentEndpoints() throws Exception {
		long material = createMaterial("Zz Test Forever", Map.of());
		JsonNode movement = body(adjust(material, "5", "Opening stock"));
		long id = movement.get("id").asLong();

		assertThat(http.delete(MOVEMENTS + "/" + id, owner.headers()).status()).isIn(404, 405);
		assertThat(http.put(MOVEMENTS + "/" + id, "{}", owner.headers()).status()).isIn(404, 405);
		assertThat(http.delete(ADJUSTMENTS + "/" + id, owner.headers()).status()).isIn(404, 405);
		assertThat(movementCount(material)).isEqualTo(1);
	}
}
