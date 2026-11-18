package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

// The entity's own guard on the quantity in hand. The service checks first (409 INSUFFICIENT_STOCK) and the database refuses a
// negative quantity too; this is the last line of defence in between, so it is tested on its own, without a database.
class RawMaterialTests {

	private RawMaterial aMaterial() {
		return RawMaterial.create(new RawMaterial.Details("Zz Test Entity", "g", new BigDecimal("10"), true), null);
	}

	@Test
	void aNewMaterialHasNothingInHandAndChangesAddUp() {
		RawMaterial material = aMaterial();
		assertThat(material.getCurrentStock()).isEqualByComparingTo("0");

		material.applyChange(new BigDecimal("5.500"));
		material.applyChange(new BigDecimal("-2.250"));

		assertThat(material.getCurrentStock()).isEqualByComparingTo("3.250");
	}

	@Test
	void theQuantityCanFallToExactlyNothing() {
		RawMaterial material = aMaterial();
		material.applyChange(new BigDecimal("5"));

		material.applyChange(new BigDecimal("-5"));

		assertThat(material.getCurrentStock()).isEqualByComparingTo("0");
	}

	@Test
	void aChangeThatWouldGoBelowNothingIsRefusedAndLeavesTheQuantityAlone() {
		RawMaterial material = aMaterial();
		material.applyChange(new BigDecimal("5"));

		assertThatThrownBy(() -> material.applyChange(new BigDecimal("-5.001"))).isInstanceOf(IllegalStateException.class);

		assertThat(material.getCurrentStock()).isEqualByComparingTo("5");
	}
}
