package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// POST /api/v1/admin/stock-adjustments (A10): a manual change to a material's stock, up or down, always with a reason. It writes
// an ADJUSTMENT stock movement and the new quantity in one transaction. Stock can never go below nothing (409 INSUFFICIENT_STOCK).
class StockAdjustmentTests extends AdminInventoryTestBase {

	private long materialWith(String name, String stock) {
		return insertStockedMaterial(name, stock);
	}

	// A material that already holds stock, through the front door: an opening adjustment.
	private long insertStockedMaterial(String name, String stock) {
		try {
			long id = createMaterial(name, Map.of("unit", "g"));
			if (new java.math.BigDecimal(stock).signum() > 0) {
				assertThat(adjust(id, stock, "Opening stock").status()).isEqualTo(201);
			}
			return id;
		}
		catch (Exception exception) {
			throw new IllegalStateException(exception);
		}
	}

	@Test
	void anAdjustmentCanRaiseTheStock() throws Exception {
		long material = materialWith("Zz Test Raise", "100");

		Reply reply = adjust(material, "25.5", "Found in the back store");

		assertThat(reply.status()).isEqualTo(201);
		assertThat(stockOf(material)).isEqualByComparingTo("125.5");
		assertStockEqualsTheSumOfTheMovements();
	}

	@Test
	void anAdjustmentCanLowerTheStockDownToExactlyNothing() throws Exception {
		long material = materialWith("Zz Test Lower", "50");

		assertThat(adjust(material, "-20", "Spillage during filling").status()).isEqualTo(201);
		assertThat(stockOf(material)).isEqualByComparingTo("30");
		assertThat(adjust(material, "-30", "Used up").status()).isEqualTo(201);
		assertThat(stockOf(material)).isEqualByComparingTo("0");
		assertStockEqualsTheSumOfTheMovements();
	}

	@Test
	void theMovementIsAnAdjustmentWithItsReasonAndNoPurchase() throws Exception {
		long material = materialWith("Zz Test Movement", "10");

		JsonNode created = body(adjust(material, "-4.25", "Spillage during filling"));

		assertThat(created.get("type").asString()).isEqualTo("ADJUSTMENT");
		assertThat(created.get("quantityChange").asString()).isEqualTo("-4.250");
		assertThat(created.get("reason").asString()).isEqualTo("Spillage during filling");
		assertThat(created.get("materialId").asLong()).isEqualTo(material);
		assertThat(created.get("material").asString()).isEqualTo("Zz Test Movement");
		assertThat(created.get("unit").asString()).isEqualTo("g");
		assertThat(created.has("purchaseId")).isFalse();
		assertThat(created.has("id")).isTrue();
		assertStampedJustNow(created);
		Map<String, Object> row = jdbc.queryForMap("SELECT type, reference_id FROM stock_movements WHERE id = ?", created.get("id").asLong());
		assertThat(row.get("type")).isEqualTo("ADJUSTMENT");
		assertThat(row.get("reference_id")).isNull();
	}

	@Test
	void takingMoreThanIsInHandIsRefusedWithWhatIsInHandAndNothingChanges() throws Exception {
		long material = materialWith("Zz Test Short", "50");

		Reply reply = adjust(material, "-50.001", "Mistake");

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("INSUFFICIENT_STOCK");
		assertThat(body(reply).get("message").asString()).isEqualTo("Only 50.000 g is in hand.");
		assertThat(stockOf(material)).isEqualByComparingTo("50");
		assertThat(movementCount(material)).isEqualTo(1);
		assertStockEqualsTheSumOfTheMovements();
	}

	@Test
	void takingAnythingFromNothingIsRefused() throws Exception {
		long material = createMaterial("Zz Test Empty", Map.of());

		Reply reply = adjust(material, "-0.001", "Mistake");

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("INSUFFICIENT_STOCK");
		assertThat(movementCount(material)).isZero();
	}

	@Test
	void aChangeOfNothingIsRefusedOnTheAmountField() throws Exception {
		long material = createMaterial("Zz Test Zero", Map.of());

		for (String zero : List.of("0", "0.000", "-0")) {
			Reply reply = adjust(material, zero, "Nothing");
			assertThat(reply.status()).as(zero).isEqualTo(400);
			assertThat(names(body(reply).get("fieldErrors"))).as(zero).contains("quantityChange");
		}
		assertThat(movementCount(material)).isZero();
	}

	@Test
	void theAmountHasAtMostThreeDecimalsAndNineDigits() throws Exception {
		long material = createMaterial("Zz Test Digits", Map.of());

		for (String bad : List.of("1.2345", "1000000000", "-1000000000")) {
			Reply reply = adjust(material, bad, "Too precise");
			assertThat(reply.status()).as(bad).isEqualTo(400);
			assertThat(names(body(reply).get("fieldErrors"))).as(bad).contains("quantityChange");
		}
	}

	@Test
	void everyAdjustmentSaysWhy() throws Exception {
		long material = materialWith("Zz Test Why", "10");

		Reply missing = postJson(ADJUSTMENTS, Map.of("materialId", material, "quantityChange", "1"));
		Reply blank = adjust(material, "1", "   ");
		Reply tooLong = adjust(material, "1", "x".repeat(301));
		Reply longest = adjust(material, "1", "x".repeat(300));

		assertThat(missing.status()).isEqualTo(400);
		assertThat(names(body(missing).get("fieldErrors"))).contains("reason");
		assertThat(blank.status()).isEqualTo(400);
		assertThat(names(body(blank).get("fieldErrors"))).contains("reason");
		assertThat(tooLong.status()).isEqualTo(400);
		assertThat(longest.status()).isEqualTo(201);
		assertThat(movementCount(material)).isEqualTo(2);
	}

	@Test
	void theReasonIsTrimmed() throws Exception {
		long material = createMaterial("Zz Test Trim", Map.of());

		JsonNode created = body(adjust(material, "5", "  Opening stock  "));

		assertThat(created.get("reason").asString()).isEqualTo("Opening stock");
	}

	@Test
	void aMaterialThatDoesNotExistOrIsMissingIsRefusedOnTheMaterialField() throws Exception {
		Reply unknown = adjust(999999999L, "1", "Nothing there");
		Reply missing = postJson(ADJUSTMENTS, Map.of("quantityChange", "1", "reason", "x"));

		assertThat(unknown.status()).isEqualTo(400);
		assertThat(names(body(unknown).get("fieldErrors"))).contains("materialId");
		assertThat(missing.status()).isEqualTo(400);
		assertThat(names(body(missing).get("fieldErrors"))).contains("materialId");
	}

	@Test
	void aMaterialThatIsSwitchedOffCanStillBeAdjustedSoItsStockCanBeWrittenOff() throws Exception {
		long material = materialWith("Zz Test Written off", "40");
		jdbc.update("UPDATE raw_materials SET active = FALSE WHERE id = ?", material);

		Reply reply = adjust(material, "-40", "Stopped using it");

		assertThat(reply.status()).isEqualTo(201);
		assertThat(stockOf(material)).isEqualByComparingTo("0");
	}

	@Test
	void everyProblemIsReportedTogether() throws Exception {
		Reply all = postJson(ADJUSTMENTS, Map.of());

		assertThat(all.status()).isEqualTo(400);
		String fields = names(body(all).get("fieldErrors"));
		assertThat(fields).contains("materialId").contains("quantityChange").contains("reason");
	}

	@Test
	void aTypeSentInTheBodyIsNotReadSoItCanNeverBeUsage() throws Exception {
		long material = materialWith("Zz Test No type", "10");

		JsonNode created = body(postJson(ADJUSTMENTS, Map.of("materialId", material, "quantityChange", "-1", "reason", "x", "type", "USAGE")));

		assertThat(created.get("type").asString()).isEqualTo("ADJUSTMENT");
		List<String> types = new ArrayList<>(jdbc.queryForList("SELECT DISTINCT type FROM stock_movements WHERE material_id = ?", String.class, material));
		assertThat(types).containsExactly("ADJUSTMENT");
	}
}
