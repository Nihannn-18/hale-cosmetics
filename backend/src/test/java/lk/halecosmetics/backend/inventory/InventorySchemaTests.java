package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

// The database protects what the code also enforces (migration V7), so a bug in the code can never save a negative stock, a
// purchase of nothing, or an adjustment that does not say why. These write straight into the tables.
class InventorySchemaTests extends AdminInventoryTestBase {

	private void refused(String sql, Object... arguments) {
		assertThatThrownBy(() -> jdbc.update(sql, arguments)).isInstanceOf(DataIntegrityViolationException.class);
	}

	// --- materials and suppliers ---------------------------------------------------------------------------------------

	@Test
	void aMaterialCannotHaveNegativeStockOrANegativeMinimum() {
		refused("INSERT INTO raw_materials (name, unit, current_stock) VALUES ('Zz Test A', 'g', -1)");
		refused("INSERT INTO raw_materials (name, unit, low_stock_threshold) VALUES ('Zz Test B', 'g', -1)");
	}

	@Test
	void aMaterialHasOneOfTheKnownUnits() {
		for (String unit : new String[] { "g", "kg", "ml", "l", "units" }) {
			jdbc.update("INSERT INTO raw_materials (name, unit) VALUES (?, ?)", "Zz Test " + unit, unit);
		}

		refused("INSERT INTO raw_materials (name, unit) VALUES ('Zz Test Bad', 'pcs')");
		refused("INSERT INTO raw_materials (name, unit) VALUES ('Zz Test Bad', 'G')");
	}

	@Test
	void twoMaterialsOrTwoSuppliersCannotShareANameInAnyCase() {
		jdbc.update("INSERT INTO raw_materials (name, unit) VALUES ('Zz Test Shea', 'kg')");
		jdbc.update("INSERT INTO suppliers (name) VALUES ('Zz Test Supplier')");

		refused("INSERT INTO raw_materials (name, unit) VALUES ('zz test SHEA', 'kg')");
		refused("INSERT INTO suppliers (name) VALUES ('ZZ TEST supplier')");
	}

	@Test
	void stockCannotBeBelowZeroEvenByAnUpdate() {
		long id = insertMaterial("Zz Test Stock", "g", "10.000", "0", true);

		refused("UPDATE raw_materials SET current_stock = current_stock - 10.001 WHERE id = ?", id);
		jdbc.update("UPDATE raw_materials SET current_stock = current_stock - 10 WHERE id = ?", id);
		assertThat(jdbc.queryForObject("SELECT current_stock FROM raw_materials WHERE id = ?", java.math.BigDecimal.class, id))
				.isEqualByComparingTo("0");
	}

	// --- purchases -----------------------------------------------------------------------------------------------------

	@Test
	void aPurchaseNeedsAQuantityAndCannotCostLessThanNothing() {
		long id = insertMaterial("Zz Test Purchase", "g", "0", "0", true);

		refused("INSERT INTO raw_material_purchases (material_id, purchase_date, quantity, unit_cost, total_cost) VALUES (?, DATE '2026-11-05', 0, 1, 1)", id);
		refused("INSERT INTO raw_material_purchases (material_id, purchase_date, quantity, unit_cost, total_cost) VALUES (?, DATE '2026-11-05', -1, 1, 1)", id);
		refused("INSERT INTO raw_material_purchases (material_id, purchase_date, quantity, unit_cost, total_cost) VALUES (?, DATE '2026-11-05', 1, -1, 1)", id);
		refused("INSERT INTO raw_material_purchases (material_id, purchase_date, quantity, unit_cost, total_cost) VALUES (?, DATE '2026-11-05', 1, 1, -1)", id);
	}

	@Test
	void aPurchaseKeepsTheTotalAsTypedAndAUnitCostToFourDecimals() {
		long material = insertMaterial("Zz Test Total", "kg", "0", "0", true);

		long purchase = insertPurchase(material, "3.000", "33.3333", "100.00");

		assertThat(jdbc.queryForObject("SELECT total_cost FROM raw_material_purchases WHERE id = ?", java.math.BigDecimal.class, purchase))
				.isEqualByComparingTo("100.00");
		assertThat(jdbc.queryForObject("SELECT unit_cost FROM raw_material_purchases WHERE id = ?", java.math.BigDecimal.class, purchase))
				.isEqualByComparingTo("33.3333");
	}

	@Test
	void aFreePurchaseIsAllowed() {
		long material = insertMaterial("Zz Test Free", "g", "0", "0", true);

		insertPurchase(material, "10.000", "0", "0");
	}

	// --- stock movements -----------------------------------------------------------------------------------------------

	@Test
	void aMovementChangesStockByAmountNotByNothing() {
		long material = insertMaterial("Zz Test Move", "g", "0", "0", true);

		refused("INSERT INTO stock_movements (material_id, type, quantity_change, reason) VALUES (?, 'ADJUSTMENT', 0, 'x')", material);
		jdbc.update("INSERT INTO stock_movements (material_id, type, quantity_change, reason) VALUES (?, 'ADJUSTMENT', -5, 'Spillage')", material);
	}

	@Test
	void everyAdjustmentSaysWhy() {
		long material = insertMaterial("Zz Test Why", "g", "0", "0", true);

		refused("INSERT INTO stock_movements (material_id, type, quantity_change) VALUES (?, 'ADJUSTMENT', 5)", material);
		refused("INSERT INTO stock_movements (material_id, type, quantity_change, reason) VALUES (?, 'ADJUSTMENT', 5, '   ')", material);
	}

	@Test
	void aPurchaseMovementPointsAtItsPurchaseAndOnlyAddsStock() {
		long material = insertMaterial("Zz Test Link", "g", "0", "0", true);
		long purchase = insertPurchase(material, "10.000", "1", "10.00");

		jdbc.update("INSERT INTO stock_movements (material_id, type, quantity_change, reference_id) VALUES (?, 'PURCHASE', 10, ?)", material, purchase);
		refused("INSERT INTO stock_movements (material_id, type, quantity_change) VALUES (?, 'PURCHASE', 10)", material);
		refused("INSERT INTO stock_movements (material_id, type, quantity_change, reference_id) VALUES (?, 'PURCHASE', -10, ?)", material, purchase);
		refused("INSERT INTO stock_movements (material_id, type, quantity_change, reference_id) VALUES (?, 'PURCHASE', 10, 999999999)", material);
	}

	@Test
	void anAdjustmentPointsAtNoPurchase() {
		long material = insertMaterial("Zz Test Nothing", "g", "0", "0", true);
		long purchase = insertPurchase(material, "10.000", "1", "10.00");

		refused("INSERT INTO stock_movements (material_id, type, quantity_change, reference_id, reason) VALUES (?, 'ADJUSTMENT', 1, ?, 'x')", material, purchase);
	}

	@Test
	void thereIsNoMovementOfAnyOtherKind_UsageIsNotInVersionOne() {
		long material = insertMaterial("Zz Test Usage", "g", "0", "0", true);

		refused("INSERT INTO stock_movements (material_id, type, quantity_change, reason) VALUES (?, 'USAGE', -5, 'Used in a batch')", material);
		refused("INSERT INTO stock_movements (material_id, type, quantity_change, reason) VALUES (?, 'BATCH', -5, 'Used in a batch')", material);
	}
}
