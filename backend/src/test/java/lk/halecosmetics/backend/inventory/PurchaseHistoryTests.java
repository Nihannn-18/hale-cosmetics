package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

// GET /api/v1/admin/purchases?material=&from=&to=&page= (A9): the purchase history, newest purchase date first, in pages, with
// filters for one material and for a range of dates (both ends included).
class PurchaseHistoryTests extends AdminInventoryTestBase {

	private List<String> datesIn(JsonNode page) {
		List<String> found = new ArrayList<>();
		page.get("items").forEach(item -> found.add(item.get("purchaseDate").asString()));
		return found;
	}

	private void buyOn(long material, String date, String total) throws Exception {
		assertThat(buy(material, Map.of("purchaseDate", date, "totalCost", total, "quantity", "10")).status()).isEqualTo(201);
	}

	@Test
	void listsAMaterialsPurchasesNewestDateFirstThenNewestEntryFirst() throws Exception {
		long material = createMaterial("Zz Test Order", Map.of());
		buyOn(material, "2026-10-01", "1.00");
		buyOn(material, "2026-11-05", "2.00");
		buyOn(material, "2026-11-05", "3.00");
		buyOn(material, "2026-09-15", "4.00");

		JsonNode page = body(ownerGet(PURCHASES + "?material=" + material));

		assertThat(datesIn(page)).containsExactly("2026-11-05", "2026-11-05", "2026-10-01", "2026-09-15");
		List<String> totals = new ArrayList<>();
		page.get("items").forEach(item -> totals.add(item.get("totalCost").asString()));
		assertThat(totals).containsExactly("3.00", "2.00", "1.00", "4.00");
	}

	@Test
	void theDateRangeIncludesBothEnds() throws Exception {
		long material = createMaterial("Zz Test Range", Map.of());
		// September, with a day either side: dates that are safely in the past, because a purchase cannot be dated in the future.
		for (String date : List.of("2026-08-31", "2026-09-01", "2026-09-15", "2026-09-30", "2026-10-01")) {
			buyOn(material, date, "1.00");
		}

		JsonNode september = body(ownerGet(PURCHASES + "?material=" + material + "&from=2026-09-01&to=2026-09-30"));
		JsonNode fromOnly = body(ownerGet(PURCHASES + "?material=" + material + "&from=2026-09-30"));
		JsonNode toOnly = body(ownerGet(PURCHASES + "?material=" + material + "&to=2026-08-31"));

		assertThat(datesIn(september)).containsExactly("2026-09-30", "2026-09-15", "2026-09-01");
		assertThat(datesIn(fromOnly)).containsExactly("2026-10-01", "2026-09-30");
		assertThat(datesIn(toOnly)).containsExactly("2026-08-31");
	}

	@Test
	void withNoSizeAPageHoldsTwentyAndHasTheRestOnTheNext() throws Exception {
		long material = createMaterial("Zz Test Default size", Map.of());
		for (int number = 1; number <= 21; number++) {
			buyOn(material, "2026-10-01", number + ".00");
		}

		JsonNode first = body(ownerGet(PURCHASES + "?material=" + material));
		JsonNode second = body(ownerGet(PURCHASES + "?material=" + material + "&page=1"));

		assertThat(first.get("size").asInt()).isEqualTo(20);
		assertThat(first.get("items")).hasSize(20);
		assertThat(first.get("totalPages").asInt()).isEqualTo(2);
		assertThat(second.get("items")).hasSize(1);
	}

	@Test
	void aBadDateOrARangeThatRunsBackwardsIs400() throws Exception {
		assertThat(ownerGet(PURCHASES + "?from=yesterday").status()).isEqualTo(400);
		assertThat(ownerGet(PURCHASES + "?to=2026-13-40").status()).isEqualTo(400);
		assertThat(ownerGet(PURCHASES + "?from=2026-11-30&to=2026-11-01").status()).isEqualTo(400);
		assertThat(ownerGet(PURCHASES + "?from=2026-11-30&to=2026-11-30").status()).isEqualTo(200);
	}

	@Test
	void filtersToOneMaterialAndLeavesTheOthersOut() throws Exception {
		long mine = createMaterial("Zz Test Mine", Map.of());
		long other = createMaterial("Zz Test Other", Map.of());
		buyOn(mine, "2026-11-05", "1.00");
		buyOn(other, "2026-11-05", "2.00");

		JsonNode page = body(ownerGet(PURCHASES + "?material=" + mine));

		assertThat(page.get("items")).hasSize(1);
		assertThat(page.get("items").get(0).get("material").asString()).isEqualTo("Zz Test Mine");
	}

	@Test
	void pagesTellHowManyThereAre() throws Exception {
		long material = createMaterial("Zz Test Pages", Map.of());
		for (int day = 1; day <= 5; day++) {
			buyOn(material, "2026-11-0" + day, "1.00");
		}

		JsonNode first = body(ownerGet(PURCHASES + "?material=" + material + "&size=2"));
		JsonNode last = body(ownerGet(PURCHASES + "?material=" + material + "&size=2&page=2"));

		assertThat(datesIn(first)).containsExactly("2026-11-05", "2026-11-04");
		assertThat(first.get("totalItems").asInt()).isEqualTo(5);
		assertThat(first.get("totalPages").asInt()).isEqualTo(3);
		assertThat(datesIn(last)).containsExactly("2026-11-01");
	}

	@Test
	void theSizeAndPageAreHeldToTheLimits() throws Exception {
		assertThat(ownerGet(PURCHASES + "?size=0").status()).isEqualTo(400);
		assertThat(ownerGet(PURCHASES + "?size=101").status()).isEqualTo(400);
		assertThat(ownerGet(PURCHASES + "?page=-1").status()).isEqualTo(400);
		assertThat(ownerGet(PURCHASES + "?material=abc").status()).isEqualTo(400);
	}

	@Test
	void aPurchaseShowsTheSupplierWhenThereIsOne() throws Exception {
		long supplier = createSupplier("Zz Test History Supplier");
		long material = createMaterial("Zz Test With supplier", Map.of());
		buy(material, Map.of("supplierId", supplier));
		long plain = createMaterial("Zz Test No supplier", Map.of());
		buy(plain, Map.of());

		JsonNode withSupplier = body(ownerGet(PURCHASES + "?material=" + material)).get("items").get(0);
		JsonNode without = body(ownerGet(PURCHASES + "?material=" + plain)).get("items").get(0);

		assertThat(withSupplier.get("supplier").get("name").asString()).isEqualTo("Zz Test History Supplier");
		assertThat(without.has("supplier")).isFalse();
	}

	@Test
	void thereIsNoWayToEditOrDeleteAPurchase() throws Exception {
		long material = createMaterial("Zz Test Kept", Map.of());
		long id = body(buy(material, Map.of())).get("id").asLong();

		assertThat(http.delete(PURCHASES + "/" + id, owner.headers()).status()).isIn(404, 405);
		assertThat(http.put(PURCHASES + "/" + id, "{}", owner.headers()).status()).isIn(404, 405);
		assertThat(purchaseCount(material)).isEqualTo(1);
		assertThat(stockOf(material)).isEqualByComparingTo("2000");
	}
}
