package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;

// A material's unit cannot change once any stock has been recorded: 500 g becoming 500 kg would silently turn every quantity
// in the history into something else.
class UnitLockTests extends AdminInventoryTestBase {

	@Test
	void theUnitCanChangeWhileNothingHasBeenRecorded() throws Exception {
		long id = createMaterial("Zz Test Fresh", Map.of("unit", "g"));

		Reply reply = putJson(MATERIALS + "/" + id, material("Zz Test Fresh", Map.of("unit", "kg")));

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply).get("unit").asString()).isEqualTo("kg");
	}

	@Test
	void theUnitCannotChangeOnceThereIsAPurchase() throws Exception {
		long id = createMaterial("Zz Test Bought", Map.of("unit", "g"));
		buy(id, Map.of());

		Reply reply = putJson(MATERIALS + "/" + id, material("Zz Test Bought", Map.of("unit", "kg")));

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("UNIT_LOCKED");
		assertThat(jdbc.queryForObject("SELECT unit FROM raw_materials WHERE id = ?", String.class, id)).isEqualTo("g");
	}

	@Test
	void theUnitCannotChangeOnceThereIsAnAdjustmentEither() throws Exception {
		long id = createMaterial("Zz Test Adjusted", Map.of("unit", "ml"));
		adjust(id, "10", "Opening stock");

		Reply reply = putJson(MATERIALS + "/" + id, material("Zz Test Adjusted", Map.of("unit", "l")));

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("UNIT_LOCKED");
	}

	@Test
	void everythingElseCanStillBeEditedWhenTheUnitIsTheSame() throws Exception {
		long id = createMaterial("Zz Test Same unit", Map.of("unit", "g"));
		buy(id, Map.of());

		Reply reply = putJson(MATERIALS + "/" + id, material("Zz Test Renamed", Map.of("unit", "g", "lowStockThreshold", "500", "active", false)));

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply).get("name").asString()).isEqualTo("Zz Test Renamed");
		assertThat(body(reply).get("lowStockThreshold").asString()).isEqualTo("500.000");
		assertThat(body(reply).get("active").asBoolean()).isFalse();
	}

	@Test
	void aMaterialCreatedWithOpeningStockHasItsUnitLockedFromTheStart() throws Exception {
		long id = createMaterial("Zz Test Opened", Map.of("unit", "g", "openingStock", "5"));

		assertThat(putJson(MATERIALS + "/" + id, material("Zz Test Opened", Map.of("unit", "kg"))).status()).isEqualTo(409);
	}
}
