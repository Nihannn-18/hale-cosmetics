package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

// GET /api/v1/admin/materials/low-stock (A11): the active materials at or below their minimum, which the Low stock tab and the
// overview show. Switched-off materials are never on it.
class LowStockTests extends AdminInventoryTestBase {

	private List<String> lowNames() throws Exception {
		return namesIn(body(ownerGet(MATERIALS + "/low-stock"))).stream().filter(name -> name.startsWith("Zz Test")).toList();
	}

	@Test
	void listsAMaterialBelowItsMinimum() throws Exception {
		insertMaterial("Zz Test Below", "g", "120.000", "250.000", true);

		assertThat(lowNames()).containsExactly("Zz Test Below");
	}

	@Test
	void listsAMaterialExactlyAtItsMinimumButNotOneAboveIt() throws Exception {
		insertMaterial("Zz Test At", "g", "250.000", "250.000", true);
		insertMaterial("Zz Test Just Above", "g", "250.001", "250.000", true);

		assertThat(lowNames()).containsExactly("Zz Test At");
	}

	@Test
	void doesNotListAMaterialThatIsSwitchedOffHoweverLowItIs() throws Exception {
		insertMaterial("Zz Test Off", "g", "0", "250.000", false);

		assertThat(lowNames()).isEmpty();
	}

	@Test
	void aMaterialWithNoMinimumIsLowOnlyWhenItIsOut() throws Exception {
		insertMaterial("Zz Test No Minimum Out", "g", "0", "0", true);
		insertMaterial("Zz Test No Minimum In", "g", "1", "0", true);

		assertThat(lowNames()).containsExactly("Zz Test No Minimum Out");
	}

	@Test
	void isInTheOrderOfTheNamesIgnoringCaseAndSaysHowMuchIsLeft() throws Exception {
		insertMaterial("Zz Test b second", "kg", "3.200", "5.000", true);
		insertMaterial("Zz Test A first", "g", "120.000", "250.000", true);

		JsonNode all = body(ownerGet(MATERIALS + "/low-stock"));

		assertThat(lowNames()).containsExactly("Zz Test A first", "Zz Test b second");
		for (JsonNode item : all) {
			if (item.get("name").asString().equals("Zz Test A first")) {
				assertThat(item.get("currentStock").asString()).isEqualTo("120.000");
				assertThat(item.get("lowStockThreshold").asString()).isEqualTo("250.000");
				assertThat(item.get("unit").asString()).isEqualTo("g");
				assertThat(item.get("low").asBoolean()).isTrue();
			}
		}
	}

	@Test
	void theLowFlagIsTrueExactlyAtTheMinimumAndFalseJustAboveIt() throws Exception {
		long at = insertMaterial("Zz Test Flag At", "g", "250.000", "250.000", true);
		long above = insertMaterial("Zz Test Flag Above", "g", "250.001", "250.000", true);

		assertThat(body(ownerGet(MATERIALS + "/" + at)).get("low").asBoolean()).isTrue();
		assertThat(body(ownerGet(MATERIALS + "/" + above)).get("low").asBoolean()).isFalse();
	}

	@Test
	void theLowFlagOnEveryMaterialAgreesWithThisList() throws Exception {
		insertMaterial("Zz Test Flag Low", "g", "1", "5", true);
		insertMaterial("Zz Test Flag Fine", "g", "9", "5", true);
		insertMaterial("Zz Test Flag Off", "g", "0", "5", false);

		JsonNode all = body(ownerGet(MATERIALS));

		for (JsonNode item : all) {
			switch (item.get("name").asString()) {
				case "Zz Test Flag Low" -> assertThat(item.get("low").asBoolean()).isTrue();
				case "Zz Test Flag Fine" -> assertThat(item.get("low").asBoolean()).isFalse();
				case "Zz Test Flag Off" -> assertThat(item.get("low").asBoolean()).isFalse();
				default -> {
				}
			}
		}
	}
}
