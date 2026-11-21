package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.YearMonth;
import java.time.ZoneId;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// GET /admin/reports/purchases?month=YYYY-MM: the monthly "Raw material purchase expenditure" report (the design's table): for
// each material, what was spent this month and last month, and the change, with a total row. It adds up purchases only.
class PurchaseReportTests extends ReportTestBase {

	@Test
	void showsEachMaterialsSpendThisMonthAndLastMonthWithTheChangeAndATotalRow() throws Exception {
		long alpha = createMaterial("Zz Test Alpha arbutin", Map.of("unit", "g"));
		long amber = createMaterial("Zz Test Amber bottles", Map.of("unit", "units"));
		long shea = createMaterial("Zz Test Shea butter", Map.of("unit", "kg"));
		long fresh = createMaterial("Zz Test Fresh this month", Map.of("unit", "ml"));
		long gone = createMaterial("Zz Test Only last month", Map.of("unit", "g"));
		buyOn(alpha, "2025-02-10", "1000", "42000.00");
		buyOn(alpha, "2025-03-04", "600", "30000.00");
		buyOn(alpha, "2025-03-20", "450.5", "22500.50");
		buyOn(amber, "2025-02-12", "100", "32500.00");
		buyOn(amber, "2025-03-12", "100", "32500.00");
		buyOn(shea, "2025-02-15", "30", "36000.00");
		buyOn(shea, "2025-03-15", "24", "28800.00");
		buyOn(fresh, "2025-03-09", "5", "5000.00");
		buyOn(gone, "2025-02-01", "2", "1000.00");

		JsonNode march = report("2025-03");

		assertThat(materialsIn(march)).containsExactly("Zz Test Alpha arbutin", "Zz Test Amber bottles", "Zz Test Fresh this month",
				"Zz Test Only last month", "Zz Test Shea butter");
		JsonNode alphaLine = lineOf(march, "Zz Test Alpha arbutin");
		assertThat(alphaLine.get("materialId").asLong()).isEqualTo(alpha);
		assertThat(alphaLine.get("unit").asString()).isEqualTo("g");
		assertThat(alphaLine.get("quantity").asString()).isEqualTo("1050.500");
		assertThat(alphaLine.get("totalCost").asString()).isEqualTo("52500.50");
		assertThat(alphaLine.get("previousTotalCost").asString()).isEqualTo("42000.00");
		assertThat(alphaLine.get("change").asString()).isEqualTo("10500.50");
		JsonNode amberLine = lineOf(march, "Zz Test Amber bottles");
		assertThat(amberLine.get("totalCost").asString()).isEqualTo("32500.00");
		assertThat(amberLine.get("previousTotalCost").asString()).isEqualTo("32500.00");
		assertThat(amberLine.get("change").asString()).isEqualTo("0.00");
		JsonNode sheaLine = lineOf(march, "Zz Test Shea butter");
		assertThat(sheaLine.get("change").asString()).isEqualTo("-7200.00");
		JsonNode freshLine = lineOf(march, "Zz Test Fresh this month");
		assertThat(freshLine.get("previousTotalCost").asString()).isEqualTo("0.00");
		assertThat(freshLine.get("change").asString()).isEqualTo("5000.00");
		JsonNode goneLine = lineOf(march, "Zz Test Only last month");
		assertThat(goneLine.get("totalCost").asString()).isEqualTo("0.00");
		assertThat(goneLine.get("quantity").asString()).isEqualTo("0.000");
		assertThat(goneLine.get("previousTotalCost").asString()).isEqualTo("1000.00");
		assertThat(goneLine.get("change").asString()).isEqualTo("-1000.00");

		assertThat(march.get("total").asString()).isEqualTo("118800.50");
		assertThat(march.get("previousTotal").asString()).isEqualTo("111500.00");
		assertThat(march.get("change").asString()).isEqualTo("7300.50");
	}

	@Test
	void theResponseHasItsTitleBothMonthsAndEveryAmountAsAString() throws Exception {
		long material = createMaterial("Zz Test Shape", Map.of());
		buyOn(material, "2025-03-04", "7", "70.00");

		JsonNode report = report("2025-03");

		assertThat(report.propertyNames()).containsExactlyInAnyOrder("title", "month", "previousMonth", "lines", "total",
				"previousTotal", "change");
		assertThat(report.get("title").asString()).isEqualTo("Raw material purchase expenditure");
		assertThat(report.get("month").asString()).isEqualTo("2025-03");
		assertThat(report.get("previousMonth").asString()).isEqualTo("2025-02");
		JsonNode line = lineOf(report, "Zz Test Shape");
		assertThat(line.propertyNames()).containsExactlyInAnyOrder("materialId", "material", "unit", "quantity", "totalCost",
				"previousTotalCost", "change");
		for (String field : List.of("quantity", "totalCost", "previousTotalCost", "change")) {
			assertThat(line.get(field).isString()).as(field).isTrue();
		}
		for (String field : List.of("total", "previousTotal", "change")) {
			assertThat(report.get(field).isString()).as(field).isTrue();
		}
	}

	@Test
	void aMonthRunsFromTheFirstDayToTheLastAndNothingLeaksAcrossTheEdges() throws Exception {
		long material = createMaterial("Zz Test Edges", Map.of());
		buyOn(material, "2025-01-31", "1.00");
		buyOn(material, "2025-02-01", "20.00");
		buyOn(material, "2025-02-28", "300.00");
		buyOn(material, "2025-03-01", "4000.00");

		JsonNode february = report("2025-02");
		JsonNode line = lineOf(february, "Zz Test Edges");

		assertThat(line.get("totalCost").asString()).isEqualTo("320.00");
		assertThat(line.get("previousTotalCost").asString()).isEqualTo("1.00");
		assertThat(lineOf(report("2025-03"), "Zz Test Edges").get("totalCost").asString()).isEqualTo("4000.00");
	}

	@Test
	void theTwentyNinthOfFebruaryInALeapYearBelongsToFebruary() throws Exception {
		long material = createMaterial("Zz Test Leap", Map.of());
		buyOn(material, "2024-02-29", "50.00");
		buyOn(material, "2024-03-01", "700.00");

		assertThat(lineOf(report("2024-02"), "Zz Test Leap").get("totalCost").asString()).isEqualTo("50.00");
		JsonNode march = lineOf(report("2024-03"), "Zz Test Leap");
		assertThat(march.get("totalCost").asString()).isEqualTo("700.00");
		assertThat(march.get("previousTotalCost").asString()).isEqualTo("50.00");
	}

	@Test
	void januaryIsComparedWithDecemberOfThePreviousYear() throws Exception {
		long material = createMaterial("Zz Test New year", Map.of());
		buyOn(material, "2024-12-15", "80.00");
		buyOn(material, "2025-01-10", "100.00");

		JsonNode january = report("2025-01");

		assertThat(january.get("previousMonth").asString()).isEqualTo("2024-12");
		JsonNode line = lineOf(january, "Zz Test New year");
		assertThat(line.get("previousTotalCost").asString()).isEqualTo("80.00");
		assertThat(line.get("change").asString()).isEqualTo("20.00");
	}

	@Test
	void theTotalIsWhatWasTypedNotWhatTheUnitCostMultipliesBackTo() throws Exception {
		long material = createMaterial("Zz Test Exact", Map.of());
		buyOn(material, "2025-03-04", "3", "100.00");
		buyOn(material, "2025-03-05", "3", "100.00");
		buyOn(material, "2025-03-06", "3", "100.00");

		JsonNode line = lineOf(report("2025-03"), "Zz Test Exact");

		assertThat(line.get("totalCost").asString()).isEqualTo("300.00");
		assertThat(line.get("quantity").asString()).isEqualTo("9.000");
	}

	@Test
	void aMonthWithNoPurchasesHasNoLinesAndTotalsOfNothing() throws Exception {
		JsonNode june = report("2025-06");

		assertThat(june.get("lines")).isEmpty();
		assertThat(june.get("total").asString()).isEqualTo("0.00");
		assertThat(june.get("previousTotal").asString()).isEqualTo("0.00");
		assertThat(june.get("change").asString()).isEqualTo("0.00");
	}

	@Test
	void aMonthInTheFutureIsFineAndEmpty() throws Exception {
		JsonNode future = report("2099-01");

		assertThat(future.get("month").asString()).isEqualTo("2099-01");
		assertThat(future.get("previousMonth").asString()).isEqualTo("2098-12");
		assertThat(future.get("lines")).isEmpty();
		assertThat(future.get("total").asString()).isEqualTo("0.00");
	}

	@Test
	void linesAreByMaterialNameIgnoringCase() throws Exception {
		long second = createMaterial("Zz Test b second", Map.of());
		long third = createMaterial("Zz Test C third", Map.of());
		long first = createMaterial("Zz Test A first", Map.of());
		buyOn(second, "2025-03-04", "2.00");
		buyOn(third, "2025-03-04", "3.00");
		buyOn(first, "2025-03-04", "1.00");

		assertThat(materialsIn(report("2025-03"))).containsExactly("Zz Test A first", "Zz Test b second", "Zz Test C third");
	}

	@Test
	void aMaterialThatIsSwitchedOffStaysInTheReport() throws Exception {
		long material = createMaterial("Zz Test Retired", Map.of());
		buyOn(material, "2025-03-04", "90.00");
		assertThat(putJson(MATERIALS + "/" + material, material("Zz Test Retired", Map.of("active", false))).status()).isEqualTo(200);

		JsonNode line = lineOf(report("2025-03"), "Zz Test Retired");

		assertThat(line.get("totalCost").asString()).isEqualTo("90.00");
	}

	@Test
	void adjustmentsAndOpeningStockAreNotPurchases() throws Exception {
		long counted = createMaterial("Zz Test Counted", Map.of("unit", "g", "openingStock", "500"));
		long bought = createMaterial("Zz Test Bought", Map.of("unit", "g"));
		assertThat(adjust(counted, "-50", "Spillage").status()).isEqualTo(201);
		assertThat(adjust(counted, "20", "Found more").status()).isEqualTo(201);
		buyOn(bought, "2025-03-04", "10", "100.00");
		assertThat(adjust(bought, "-5", "Spillage").status()).isEqualTo(201);

		JsonNode march = report("2025-03");

		assertThat(materialsIn(march)).containsExactly("Zz Test Bought");
		assertThat(lineOf(march, "Zz Test Bought").get("totalCost").asString()).isEqualTo("100.00");
		assertThat(lineOf(march, "Zz Test Bought").get("quantity").asString()).isEqualTo("10.000");
		assertThat(march.get("total").asString()).isEqualTo("100.00");
	}

	@Test
	void withNoMonthItIsTheCurrentMonthInColombo() throws Exception {
		long material = createMaterial("Zz Test Now", Map.of());
		YearMonth before = YearMonth.now(ZoneId.of("Asia/Colombo"));
		buy(material, Map.of("totalCost", "12.00", "quantity", "1", "purchaseDate", java.time.LocalDate.now(ZoneId.of("Asia/Colombo")).toString()));

		Reply reply = ownerGet(REPORT);

		YearMonth after = YearMonth.now(ZoneId.of("Asia/Colombo"));
		assertThat(reply.status()).isEqualTo(200);
		JsonNode report = body(reply);
		assertThat(YearMonth.parse(report.get("month").asString())).isBetween(before, after);
		assertThat(report.get("previousMonth").asString()).isEqualTo(YearMonth.parse(report.get("month").asString()).minusMonths(1).toString());
		assertThat(lineOf(report, "Zz Test Now").get("totalCost").asString()).isEqualTo("12.00");
	}

	@Test
	void aMonthThatIsNotAMonthIs400OnTheMonthField() throws Exception {
		for (String bad : List.of("2025-13", "2025-00", "2025-3", "25-03", "March", "2025-03-01", "2025%2F03", "", "%202025-03", "2025-03%20", "20250-03",
				"%2B12345-03", "0999-12", "3000-01")) {
			Reply reply = ownerGet(REPORT + "?month=" + bad);

			assertThat(reply.status()).as("month=" + bad).isEqualTo(400);
			assertThat(fieldsIn(body(reply))).as("month=" + bad).containsExactly("month");
		}
	}
}
