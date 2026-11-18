package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// Rule R5: purchases are not consumption. The report is "Raw material purchase expenditure" and its totals are exactly the sum of
// the purchases by month and material. Rule R6: sales are not profit. No profit figure anywhere: no field, no title and no endpoint.
class ReportRuleTests extends ReportTestBase {

	// R5: the totals equal the sum of the purchases, worked out here straight from the database, not from the API.
	@Test
	void everyLineAndTotalIsTheSumOfThePurchasesByMonthAndMaterial() throws Exception {
		long oil = createMaterial("Zz Test Rule oil", Map.of("unit", "ml"));
		long butter = createMaterial("Zz Test Rule butter", Map.of("unit", "g"));
		long bottles = createMaterial("Zz Test Rule bottles", Map.of("unit", "units"));
		buyOn(oil, "2025-01-03", "250", "1234.56");
		buyOn(oil, "2025-01-30", "100", "0.07");
		buyOn(oil, "2025-02-02", "75.5", "999.99");
		buyOn(oil, "2025-02-28", "10", "0.01");
		buyOn(oil, "2025-03-01", "333.333", "3333.33");
		buyOn(butter, "2025-01-15", "1", "17.17");
		buyOn(butter, "2025-03-31", "2", "20000.00");
		buyOn(bottles, "2025-02-10", "500", "0.00");
		buyOn(bottles, "2025-02-11", "500", "31250.25");
		buyOn(bottles, "2025-03-12", "1", "1.10");
		buyOn(bottles, "2025-03-12", "1", "2.20");
		buyOn(bottles, "2025-03-12", "1", "3.30");

		for (String month : List.of("2025-01", "2025-02", "2025-03")) {
			String previous = java.time.YearMonth.parse(month).minusMonths(1).toString();
			JsonNode report = report(month);
			Map<String, BigDecimal> thisMonth = sumsFromTheDatabase(month);
			Map<String, BigDecimal> lastMonth = sumsFromTheDatabase(previous);
			java.util.Set<String> bought = new java.util.HashSet<>(thisMonth.keySet());
			bought.addAll(lastMonth.keySet());

			// A material is on the report if it was bought this month or last, and each column is its own month's sum.
			assertThat(new java.util.HashSet<>(materialsIn(report))).as(month + " materials").isEqualTo(bought);
			for (JsonNode line : report.get("lines")) {
				String name = line.get("material").asString();
				assertThat(new BigDecimal(line.get("totalCost").asString())).as(month + " " + name)
						.isEqualByComparingTo(thisMonth.getOrDefault(name, BigDecimal.ZERO));
				assertThat(new BigDecimal(line.get("previousTotalCost").asString())).as(previous + " " + name)
						.isEqualByComparingTo(lastMonth.getOrDefault(name, BigDecimal.ZERO));
			}
			assertThat(new BigDecimal(report.get("total").asString())).as(month + " total").isEqualByComparingTo(everythingBoughtIn(month));
			assertThat(new BigDecimal(report.get("previousTotal").asString())).as(previous + " total").isEqualByComparingTo(everythingBoughtIn(previous));
		}
	}

	private BigDecimal everythingBoughtIn(String month) {
		return jdbc.queryForObject(
				"SELECT COALESCE(SUM(total_cost), 0) FROM raw_material_purchases WHERE to_char(purchase_date, 'YYYY-MM') = ?",
				BigDecimal.class, month);
	}

	private Map<String, BigDecimal> sumsFromTheDatabase(String month) {
		Map<String, BigDecimal> sums = new HashMap<>();
		jdbc.query("""
				SELECT m.name, SUM(p.total_cost) AS total FROM raw_material_purchases p JOIN raw_materials m ON m.id = p.material_id
				WHERE to_char(p.purchase_date, 'YYYY-MM') = ? GROUP BY m.name""", rs -> {
			sums.put(rs.getString("name"), rs.getBigDecimal("total"));
		}, month);
		return sums;
	}

	// R5: nothing but a purchase moves the report. A purchase added later does, and an adjustment never does.
	@Test
	void aLaterPurchaseChangesTheReportAndALaterAdjustmentDoesNot() throws Exception {
		long material = createMaterial("Zz Test Moves", Map.of("unit", "g"));
		buyOn(material, "2025-03-04", "100.00");
		JsonNode before = report("2025-03");

		assertThat(adjust(material, "-10", "Spillage").status()).isEqualTo(201);
		assertThat(adjust(material, "40", "Recount").status()).isEqualTo(201);
		JsonNode afterAdjusting = report("2025-03");
		buyOn(material, "2025-03-20", "25.00");
		JsonNode afterBuying = report("2025-03");

		assertThat(afterAdjusting).isEqualTo(before);
		assertThat(lineOf(afterBuying, "Zz Test Moves").get("totalCost").asString()).isEqualTo("125.00");
	}

	// R6: no field of either answer is about profit, cost of goods, sales or using materials up.
	@Test
	void noFieldOrTitleIsAboutProfitSalesOrUsage() throws Exception {
		long material = createMaterial("Zz Test No profit", Map.of());
		buyOn(material, "2025-03-04", "100.00");
		Pattern forbidden = Pattern.compile("profit|margin|revenue|sales|income|loss|usage|used|consum|cogs|goods|gross|net", Pattern.CASE_INSENSITIVE);

		List<String> names = new ArrayList<>();
		collectNames(report("2025-03"), names);
		collectNames(body(ownerGet(COMPARE + "?from=2025-02&to=2025-03")), names);

		assertThat(names).isNotEmpty();
		assertThat(names.stream().filter(name -> forbidden.matcher(name).find()).toList()).isEmpty();
		assertThat(report("2025-03").get("title").asString()).isEqualTo("Raw material purchase expenditure");
		assertThat(body(ownerGet(COMPARE + "?from=2025-02&to=2025-03")).get("title").asString()).isEqualTo("Raw material purchase expenditure");
	}

	private void collectNames(JsonNode node, List<String> into) {
		if (node.isObject()) {
			node.propertyNames().forEach(name -> {
				into.add(name);
				collectNames(node.get(name), into);
			});
		} else if (node.isArray()) {
			node.forEach(item -> collectNames(item, into));
		}
	}

	// R6 and R5: there is no endpoint for profit, cost of goods, sales or usage, and the report cannot be written to.
	@Test
	void thereIsNoEndpointForProfitSalesOrUsageAndTheReportCannotBeWrittenTo() throws Exception {
		for (String path : List.of("/profit", "/usage", "/consumption", "/cost-of-goods", "/sales", "/margin", "/purchases/profit", "/purchases/usage")) {
			Reply reply = ownerGet("/api/v1/admin/reports" + path);

			assertThat(reply.status()).as(path).isIn(404, 405);
		}
		assertThat(ownerGet("/api/v1/admin/reports").status()).isIn(404, 405);
		for (String path : List.of(REPORT, COMPARE)) {
			assertThat(http.post(path, "{}", owner.headers()).status()).as("POST " + path).isIn(404, 405);
			assertThat(http.put(path, "{}", owner.headers()).status()).as("PUT " + path).isIn(404, 405);
			assertThat(http.delete(path, owner.headers()).status()).as("DELETE " + path).isIn(404, 405);
		}
	}
}
