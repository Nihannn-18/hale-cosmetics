package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// POST /api/v1/admin/purchases (A9): the owner records what was bought. The total is what the owner types from the supplier's
// invoice; the server works the unit cost out from it, writes the purchase, writes a PURCHASE stock movement and raises the
// quantity in hand, all in one transaction (rule R5: a purchase is stock received, never consumption).
class PurchaseTests extends AdminInventoryTestBase {

	@Test
	void recordsAPurchaseAndRaisesTheStockWithAMovementThatPointsAtIt() throws Exception {
		long material = createMaterial("Zz Test Alpha arbutin", Map.of("unit", "g"));

		Reply reply = buy(material, Map.of());

		assertThat(reply.status()).isEqualTo(201);
		JsonNode created = body(reply);
		long purchase = created.get("id").asLong();
		assertThat(reply.headers().firstValue("Location")).hasValue("http://localhost:" + port + PURCHASES + "/" + purchase);
		assertThat(created.get("materialId").asLong()).isEqualTo(material);
		assertThat(created.get("material").asString()).isEqualTo("Zz Test Alpha arbutin");
		assertThat(created.get("unit").asString()).isEqualTo("g");
		assertThat(created.get("purchaseDate").asString()).isEqualTo("2026-11-05");
		assertThat(created.get("quantity").asString()).isEqualTo("2000.000");
		assertThat(created.get("unitCost").asString()).isEqualTo("1.5000");
		assertThat(created.get("totalCost").asString()).isEqualTo("3000.00");
		assertStampedJustNow(created);

		assertThat(stockOf(material)).isEqualByComparingTo("2000");
		Map<String, Object> movement = jdbc.queryForMap("SELECT type, quantity_change, reference_id, reason FROM stock_movements WHERE material_id = ?", material);
		assertThat(movement.get("type")).isEqualTo("PURCHASE");
		assertThat((BigDecimal) movement.get("quantity_change")).isEqualByComparingTo("2000");
		assertThat(((Number) movement.get("reference_id")).longValue()).isEqualTo(purchase);
		assertThat(movement.get("reason")).isNull();
		assertStockEqualsTheSumOfTheMovements();
	}

	@Test
	void aPurchaseHasExactlyTheFieldsThePageNeeds() throws Exception {
		long supplier = createSupplier("Zz Test Fields Supplier");
		long material = createMaterial("Zz Test Fields", Map.of());

		JsonNode created = body(buy(material, Map.of("supplierId", supplier)));

		List<String> keys = new ArrayList<>();
		created.propertyNames().forEach(keys::add);
		assertThat(keys).containsExactlyInAnyOrder("id", "materialId", "material", "unit", "supplier", "purchaseDate", "quantity", "unitCost", "totalCost", "createdAt");
		assertThat(created.get("supplier").get("name").asString()).isEqualTo("Zz Test Fields Supplier");
	}

	@Test
	void theTotalIsKeptAsTypedAndTheUnitCostIsWorkedOutFromItToFourDecimals() throws Exception {
		long material = createMaterial("Zz Test Thirds", Map.of("unit", "kg"));

		JsonNode created = body(buy(material, Map.of("quantity", "3", "totalCost", "100.00")));

		assertThat(created.get("totalCost").asString()).isEqualTo("100.00");
		assertThat(created.get("unitCost").asString()).isEqualTo("33.3333");
		assertThat(jdbc.queryForObject("SELECT total_cost FROM raw_material_purchases WHERE material_id = ?", BigDecimal.class, material)).isEqualByComparingTo("100.00");
	}

	@Test
	void theUnitCostIsRoundedHalfUp() throws Exception {
		long material = createMaterial("Zz Test Round", Map.of());

		JsonNode created = body(buy(material, Map.of("quantity", "3", "totalCost", "200.00")));

		assertThat(created.get("unitCost").asString()).isEqualTo("66.6667");
	}

	@Test
	void aFreePurchaseIsAllowed() throws Exception {
		long material = createMaterial("Zz Test Sample", Map.of());

		JsonNode created = body(buy(material, Map.of("totalCost", "0")));

		assertThat(created.get("totalCost").asString()).isEqualTo("0.00");
		assertThat(created.get("unitCost").asString()).isEqualTo("0.0000");
		assertThat(stockOf(material)).isEqualByComparingTo("2000");
	}

	@Test
	void severalPurchasesAddUp() throws Exception {
		long material = createMaterial("Zz Test Adds up", Map.of());

		buy(material, Map.of("quantity", "100", "totalCost", "10.00"));
		buy(material, Map.of("quantity", "250.5", "totalCost", "25.50"));
		buy(material, Map.of("quantity", "0.001", "totalCost", "0"));

		assertThat(stockOf(material)).isEqualByComparingTo("350.501");
		assertThat(movementCount(material)).isEqualTo(3);
		assertThat(purchaseCount(material)).isEqualTo(3);
		assertStockEqualsTheSumOfTheMovements();
	}

	// --- the date ------------------------------------------------------------------------------------------------------

	@Test
	void withNoDateTodayInColomboIsUsed() throws Exception {
		long material = createMaterial("Zz Test Today", Map.of());
		LocalDate before = LocalDate.now(ZoneId.of("Asia/Colombo"));
		java.util.LinkedHashMap<String, Object> request = new java.util.LinkedHashMap<>(purchase(material, Map.of()));
		request.remove("purchaseDate");

		JsonNode created = body(postJson(PURCHASES, request));

		LocalDate after = LocalDate.now(ZoneId.of("Asia/Colombo"));
		assertThat(LocalDate.parse(created.get("purchaseDate").asString())).isBetween(before, after);
	}

	@Test
	void aPastDateIsFineAndADateInTheFutureIsRefused() throws Exception {
		long material = createMaterial("Zz Test Dates", Map.of());
		LocalDate today = LocalDate.now(ZoneId.of("Asia/Colombo"));

		Reply past = buy(material, Map.of("purchaseDate", "2020-01-31"));
		Reply todayItself = buy(material, Map.of("purchaseDate", today.toString()));
		Reply tomorrow = buy(material, Map.of("purchaseDate", today.plusDays(1).toString()));
		Reply nextYear = buy(material, Map.of("purchaseDate", today.plusYears(1).toString()));
		Reply garbage = buy(material, Map.of("purchaseDate", "05/11/2026"));

		assertThat(past.status()).isEqualTo(201);
		assertThat(todayItself.status()).isEqualTo(201);
		for (Reply future : List.of(tomorrow, nextYear)) {
			assertThat(future.status()).isEqualTo(400);
			assertThat(names(body(future).get("fieldErrors"))).contains("purchaseDate");
		}
		assertThat(garbage.status()).isEqualTo(400);
		assertThat(purchaseCount(material)).isEqualTo(2);
	}

	// --- the supplier --------------------------------------------------------------------------------------------------

	@Test
	void theSupplierIsTheOneSentElseTheMaterialsOwnElseNone() throws Exception {
		long usual = createSupplier("Zz Test Usual");
		long other = createSupplier("Zz Test Other");
		long withSupplier = createMaterial("Zz Test With supplier", Map.of("supplierId", usual));
		long without = createMaterial("Zz Test Without supplier", Map.of());

		JsonNode sent = body(buy(withSupplier, Map.of("supplierId", other)));
		JsonNode inherited = body(buy(withSupplier, Map.of()));
		JsonNode none = body(buy(without, Map.of()));

		assertThat(sent.get("supplier").get("id").asLong()).isEqualTo(other);
		assertThat(inherited.get("supplier").get("id").asLong()).isEqualTo(usual);
		assertThat(none.has("supplier")).isFalse();
	}

	@Test
	void aSupplierThatDoesNotExistIsRefusedOnTheSupplierField() throws Exception {
		long material = createMaterial("Zz Test Bad supplier", Map.of());

		Reply reply = buy(material, Map.of("supplierId", 999999999));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(names(body(reply).get("fieldErrors"))).contains("supplierId");
		assertThat(purchaseCount(material)).isZero();
	}

	// --- the material --------------------------------------------------------------------------------------------------

	@Test
	void aMaterialThatDoesNotExistOrIsMissingIsRefusedOnTheMaterialField() throws Exception {
		Reply unknown = buy(999999999L, Map.of());
		Reply missing = postJson(PURCHASES, Map.of("purchaseDate", "2026-11-05", "quantity", "1", "totalCost", "1"));

		assertThat(unknown.status()).isEqualTo(400);
		assertThat(names(body(unknown).get("fieldErrors"))).contains("materialId");
		assertThat(missing.status()).isEqualTo(400);
		assertThat(names(body(missing).get("fieldErrors"))).contains("materialId");
	}

	@Test
	void aMaterialThatIsSwitchedOffCannotBeBoughtAndNothingIsWritten() throws Exception {
		long material = createMaterial("Zz Test Retired", Map.of("active", false));

		Reply reply = buy(material, Map.of());

		assertThat(reply.status()).isEqualTo(400);
		assertThat(names(body(reply).get("fieldErrors"))).contains("materialId");
		assertThat(body(reply).get("fieldErrors").get(0).get("message").asString()).contains("switched off");
		assertThat(purchaseCount(material)).isZero();
		assertThat(movementCount(material)).isZero();
		assertThat(stockOf(material)).isEqualByComparingTo("0");
	}

	// --- the numbers ---------------------------------------------------------------------------------------------------

	@Test
	void theQuantityMustBeMoreThanNothingWithAtMostThreeDecimals() throws Exception {
		long material = createMaterial("Zz Test Quantity", Map.of());

		for (String bad : List.of("0", "-1", "0.0005", "1.2345", "1000000000")) {
			Reply reply = buy(material, Map.of("quantity", bad));
			assertThat(reply.status()).as(bad).isEqualTo(400);
			assertThat(names(body(reply).get("fieldErrors"))).as(bad).contains("quantity");
		}
		assertThat(buy(material, Map.of("quantity", "0.001")).status()).isEqualTo(201);
		assertThat(purchaseCount(material)).isEqualTo(1);
	}

	@Test
	void theTotalIsNotNegativeAndHasAtMostTwoDecimals() throws Exception {
		long material = createMaterial("Zz Test Total", Map.of());

		// 10000000000.00 has 11 digits before the point, one more than the column holds.
		for (String bad : List.of("-0.01", "1.005", "10000000000.00", "100000000000")) {
			Reply reply = buy(material, Map.of("totalCost", bad));
			assertThat(reply.status()).as(bad).isEqualTo(400);
			assertThat(names(body(reply).get("fieldErrors"))).as(bad).contains("totalCost");
		}
		assertThat(purchaseCount(material)).isZero();

		Reply biggest = buy(material, Map.of("quantity", "1", "totalCost", "9999999999.99"));

		assertThat(biggest.status()).isEqualTo(201);
		assertThat(body(biggest).get("totalCost").asString()).isEqualTo("9999999999.99");
	}

	@Test
	void aCostTooLargeForItsQuantityIsRefusedBeforeAnythingIsWritten() throws Exception {
		long material = createMaterial("Zz Test Too dear", Map.of());

		Reply reply = buy(material, Map.of("quantity", "0.001", "totalCost", "9999999999.99"));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(names(body(reply).get("fieldErrors"))).contains("totalCost");
		assertThat(purchaseCount(material)).isZero();
		assertThat(movementCount(material)).isZero();
		assertThat(stockOf(material)).isEqualByComparingTo("0");
	}

	// The unit cost column holds 10 digits before the point, so 10,000,000,000 is the first cost that does not fit.
	@Test
	void theUnitCostLimitIsExactlyTenBillion() throws Exception {
		long material = createMaterial("Zz Test Edge", Map.of());

		Reply atTheLimit = buy(material, Map.of("quantity", "0.001", "totalCost", "10000000.00"));
		Reply justUnder = buy(material, Map.of("quantity", "0.001", "totalCost", "9999999.99"));

		assertThat(atTheLimit.status()).isEqualTo(400);
		assertThat(names(body(atTheLimit).get("fieldErrors"))).contains("totalCost");
		assertThat(justUnder.status()).isEqualTo(201);
		assertThat(body(justUnder).get("unitCost").asString()).isEqualTo("9999999990.0000");
		assertThat(purchaseCount(material)).isEqualTo(1);
	}

	@Test
	void theMaterialTheQuantityAndTheTotalAreEachRequired() throws Exception {
		long material = createMaterial("Zz Test Required", Map.of());

		for (String field : List.of("materialId", "quantity", "totalCost")) {
			java.util.LinkedHashMap<String, Object> request = new java.util.LinkedHashMap<>(purchase(material, Map.of()));
			request.remove(field);
			Reply missing = postJson(PURCHASES, request);
			request.put(field, null);
			Reply empty = postJson(PURCHASES, request);

			assertThat(missing.status()).as(field + " missing").isEqualTo(400);
			assertThat(names(body(missing).get("fieldErrors"))).as(field + " missing").contains(field);
			assertThat(empty.status()).as(field + " null").isEqualTo(400);
			assertThat(names(body(empty).get("fieldErrors"))).as(field + " null").contains(field);
		}
		assertThat(purchaseCount(material)).isZero();
	}

	@Test
	void everyProblemIsReportedTogetherAndNothingIsWritten() throws Exception {
		Reply all = postJson(PURCHASES, Map.of("quantity", "-1", "totalCost", "-1"));

		assertThat(all.status()).isEqualTo(400);
		String fields = names(body(all).get("fieldErrors"));
		assertThat(fields).contains("materialId").contains("quantity").contains("totalCost");
	}

	@Test
	void aBodyThatIsNotJsonIs400() throws Exception {
		assertThat(http.post(PURCHASES, "not json", owner.headers()).status()).isEqualTo(400);
	}
}
