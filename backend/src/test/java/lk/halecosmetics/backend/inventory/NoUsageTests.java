package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

// Rule R5: purchases are not consumption. Version one records what was bought and moves stock by hand with a reason; it never
// records using a material in a batch, and nothing in the API can.
class NoUsageTests extends AdminInventoryTestBase {

	@Test
	void thereIsNoEndpointThatRecordsUsageOrABatch() throws Exception {
		long material = createMaterial("Zz Test No usage", Map.of("unit", "g", "openingStock", "100"));
		String body = "{\"materialId\":" + material + ",\"quantity\":\"10\",\"reason\":\"Used in a batch\"}";

		for (String path : List.of("/api/v1/admin/usage", "/api/v1/admin/stock-usage", "/api/v1/admin/material-usage", "/api/v1/admin/batches",
				"/api/v1/admin/production", "/api/v1/admin/consumption", "/api/v1/admin/stock-movements", "/api/v1/admin/materials/" + material + "/use")) {
			int status = http.post(path, body, owner.headers()).status();
			assertThat(status).as(path).isIn(404, 405);
		}
		assertThat(stockOf(material)).isEqualByComparingTo("100");
		assertThat(movementCount(material)).isEqualTo(1);
	}

	@Test
	void noMovementCanBeOfAnyKindExceptAPurchaseOrAnAdjustment() throws Exception {
		long material = createMaterial("Zz Test Kinds", Map.of("unit", "g"));
		buy(material, Map.of());
		adjust(material, "-10", "Spillage");

		List<String> kinds = jdbc.queryForList("SELECT DISTINCT type FROM stock_movements WHERE material_id = ? ORDER BY type", String.class, material);

		assertThat(kinds).containsExactly("ADJUSTMENT", "PURCHASE");
	}

	@Test
	void theAdjustmentEndpointCannotBeAskedToRecordUsage() throws Exception {
		long material = createMaterial("Zz Test Not usage", Map.of("unit", "g", "openingStock", "50"));

		for (String type : List.of("USAGE", "CONSUMPTION", "BATCH")) {
			Object body = Map.of("materialId", material, "quantityChange", "-1", "reason", "x", "type", type);
			assertThat(postJson(ADJUSTMENTS, body).status()).isEqualTo(201);
		}

		assertThat(jdbc.queryForList("SELECT DISTINCT type FROM stock_movements WHERE material_id = ?", String.class, material)).containsExactly("ADJUSTMENT");
	}
}
