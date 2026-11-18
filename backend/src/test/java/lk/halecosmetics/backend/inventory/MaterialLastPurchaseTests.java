package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// The materials list shows each material's last purchase (the design's "Unit cost" and "Last purchase" columns): the date and the
// unit cost of the most recent purchase. A material that has never been bought has neither.
class MaterialLastPurchaseTests extends AdminInventoryTestBase {

	private JsonNode materialNamed(JsonNode all, String name) {
		for (JsonNode item : all) {
			if (item.get("name").asString().equals(name)) {
				return item;
			}
		}
		throw new AssertionError("No material named " + name);
	}

	@Test
	void aMaterialThatWasNeverBoughtHasNoLastPurchase() throws Exception {
		createMaterial("Zz Test Never", Map.of());

		JsonNode material = materialNamed(body(ownerGet(MATERIALS)), "Zz Test Never");

		assertThat(material.has("lastPurchase")).isFalse();
	}

	@Test
	void showsTheDateAndUnitCostOfTheMostRecentPurchaseByDateNotByEntry() throws Exception {
		long id = createMaterial("Zz Test Last", Map.of());
		buy(id, Map.of("purchaseDate", "2026-11-05", "quantity", "10", "totalCost", "20.00"));
		buy(id, Map.of("purchaseDate", "2026-10-01", "quantity", "10", "totalCost", "99.00"));

		JsonNode last = materialNamed(body(ownerGet(MATERIALS)), "Zz Test Last").get("lastPurchase");
		JsonNode onTheDetail = body(ownerGet(MATERIALS + "/" + id)).get("lastPurchase");

		assertThat(last.get("purchaseDate").asString()).isEqualTo("2026-11-05");
		assertThat(last.get("unitCost").asString()).isEqualTo("2.0000");
		assertThat(last.propertyNames()).containsExactlyInAnyOrder("purchaseDate", "unitCost");
		assertThat(onTheDetail.get("purchaseDate").asString()).isEqualTo("2026-11-05");
		assertThat(onTheDetail.get("unitCost").asString()).isEqualTo("2.0000");
	}

	@Test
	void ofTwoPurchasesOnTheSameDayTheLaterEntryWins() throws Exception {
		long id = createMaterial("Zz Test Same day", Map.of("lowStockThreshold", "1000"));
		buy(id, Map.of("purchaseDate", "2026-11-05", "quantity", "10", "totalCost", "10.00"));
		buy(id, Map.of("purchaseDate", "2026-11-05", "quantity", "10", "totalCost", "30.00"));

		// The list and the low-stock list read every material's last purchase in one query, the detail reads one: all three must
		// break the tie the same way.
		JsonNode onTheList = materialNamed(body(ownerGet(MATERIALS)), "Zz Test Same day").get("lastPurchase");
		JsonNode onTheLowStockList = materialNamed(body(ownerGet(MATERIALS + "/low-stock")), "Zz Test Same day").get("lastPurchase");
		JsonNode onTheDetail = body(ownerGet(MATERIALS + "/" + id)).get("lastPurchase");

		assertThat(onTheList.get("unitCost").asString()).isEqualTo("3.0000");
		assertThat(onTheLowStockList.get("unitCost").asString()).isEqualTo("3.0000");
		assertThat(onTheDetail.get("unitCost").asString()).isEqualTo("3.0000");
	}

	@Test
	void eachMaterialHasItsOwnAndTheDetailAgreesWithTheList() throws Exception {
		long a = createMaterial("Zz Test Own A", Map.of());
		long b = createMaterial("Zz Test Own B", Map.of());
		buy(a, Map.of("purchaseDate", "2026-11-05", "quantity", "10", "totalCost", "10.00"));
		buy(b, Map.of("purchaseDate", "2026-11-06", "quantity", "10", "totalCost", "50.00"));
		JsonNode all = body(ownerGet(MATERIALS));

		assertThat(materialNamed(all, "Zz Test Own A").get("lastPurchase").get("unitCost").asString()).isEqualTo("1.0000");
		assertThat(materialNamed(all, "Zz Test Own B").get("lastPurchase").get("unitCost").asString()).isEqualTo("5.0000");
		assertThat(body(ownerGet(MATERIALS + "/" + a)).get("lastPurchase").get("purchaseDate").asString()).isEqualTo("2026-11-05");
	}

	@Test
	void anEditAnswersWithTheLastPurchaseAndANewMaterialWithNone() throws Exception {
		long id = createMaterial("Zz Test Edit answer", Map.of());
		buy(id, Map.of("purchaseDate", "2026-11-05", "quantity", "10", "totalCost", "25.00"));

		JsonNode edited = body(putJson(MATERIALS + "/" + id, material("Zz Test Edit answer", Map.of("lowStockThreshold", "5"))));
		Reply created = postJson(MATERIALS, material("Zz Test Brand new", Map.of()));

		assertThat(edited.get("lastPurchase").get("purchaseDate").asString()).isEqualTo("2026-11-05");
		assertThat(edited.get("lastPurchase").get("unitCost").asString()).isEqualTo("2.5000");
		assertThat(body(created).has("lastPurchase")).isFalse();
	}

	@Test
	void theLowStockListShowsItToo() throws Exception {
		long id = createMaterial("Zz Test Low with purchase", Map.of("lowStockThreshold", "1000"));
		buy(id, Map.of("purchaseDate", "2026-11-05", "quantity", "10", "totalCost", "10.00"));

		JsonNode low = materialNamed(body(ownerGet(MATERIALS + "/low-stock")), "Zz Test Low with purchase");

		assertThat(low.get("lastPurchase").get("purchaseDate").asString()).isEqualTo("2026-11-05");
	}
}
