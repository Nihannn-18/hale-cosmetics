package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// Opening stock is the first adjustment (docs/03): a new material may be created with some in hand, which writes an ADJUSTMENT
// movement "Opening stock" in the same transaction, so the stock is still the sum of the movements.
class OpeningStockTests extends AdminInventoryTestBase {

	@Test
	void aNewMaterialWithOpeningStockHasItInHandAndAMovementThatSaysSo() throws Exception {
		Reply reply = postJson(MATERIALS, material("Zz Test Opening", Map.of("openingStock", "120.5")));

		assertThat(reply.status()).isEqualTo(201);
		JsonNode created = body(reply);
		long id = created.get("id").asLong();
		assertThat(created.get("currentStock").asString()).isEqualTo("120.500");
		assertThat(stockOf(id)).isEqualByComparingTo("120.5");
		Map<String, Object> movement = jdbc.queryForMap("SELECT type, quantity_change, reason, reference_id FROM stock_movements WHERE material_id = ?", id);
		assertThat(movement.get("type")).isEqualTo("ADJUSTMENT");
		assertThat((java.math.BigDecimal) movement.get("quantity_change")).isEqualByComparingTo("120.5");
		assertThat(movement.get("reason")).isEqualTo("Opening stock");
		assertThat(movement.get("reference_id")).isNull();
		assertStockEqualsTheSumOfTheMovements();
	}

	@Test
	void noOpeningStockOrZeroWritesNoMovement() throws Exception {
		long none = createMaterial("Zz Test No opening", Map.of());
		long zero = createMaterial("Zz Test Zero opening", Map.of("openingStock", "0"));

		assertThat(movementCount(none)).isZero();
		assertThat(movementCount(zero)).isZero();
		assertThat(stockOf(zero)).isEqualByComparingTo("0");
	}

	@Test
	void aNegativeOrTooPreciseOpeningStockIsRefusedOnThatFieldAndNoMaterialIsMade() throws Exception {
		for (String bad : new String[] { "-1", "1.2345", "1000000000" }) {
			Reply reply = postJson(MATERIALS, material("Zz Test Bad opening", Map.of("openingStock", bad)));
			assertThat(reply.status()).as(bad).isEqualTo(400);
			assertThat(names(body(reply).get("fieldErrors"))).as(bad).contains("openingStock");
		}
		assertThat(jdbc.queryForObject("SELECT count(*) FROM raw_materials WHERE name = 'Zz Test Bad opening'", Integer.class)).isZero();
	}

	@Test
	void aMaterialThatCannotBeMadeLeavesNoOpeningMovementBehind() throws Exception {
		createMaterial("Zz Test Twin", Map.of());

		Reply twin = postJson(MATERIALS, material("zz test TWIN", Map.of("openingStock", "10")));

		assertThat(twin.status()).isEqualTo(409);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM stock_movements WHERE reason = 'Opening stock' AND material_id IN (SELECT id FROM raw_materials WHERE name LIKE 'Zz Test%')", Integer.class)).isZero();
		assertStockEqualsTheSumOfTheMovements();
	}

	@Test
	void anEditNeverTouchesTheStockSoOpeningStockIsOnlyForANewMaterial() throws Exception {
		long id = createMaterial("Zz Test Edit opening", Map.of("openingStock", "10"));

		Reply edited = putJson(MATERIALS + "/" + id, material("Zz Test Edit opening", Map.of("openingStock", "99999")));

		assertThat(edited.status()).isEqualTo(200);
		assertThat(stockOf(id)).isEqualByComparingTo("10");
		assertThat(movementCount(id)).isEqualTo(1);
	}
}
