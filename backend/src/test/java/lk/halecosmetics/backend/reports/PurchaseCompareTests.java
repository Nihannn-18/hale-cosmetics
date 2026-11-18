package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// GET /admin/reports/purchases/compare?from=YYYY-MM&to=YYYY-MM: the total spent in each month of a range, with the change from
// the month before (also for the first month of the range, whose month before is outside it).
class PurchaseCompareTests extends ReportTestBase {

	private JsonNode compare(String from, String to) throws Exception {
		Reply reply = ownerGet(COMPARE + "?from=" + from + "&to=" + to);
		assertThat(reply.status()).as(from + " to " + to).isEqualTo(200);
		return body(reply);
	}

	private List<String> monthsIn(JsonNode comparison) {
		List<String> found = new ArrayList<>();
		comparison.get("months").forEach(month -> found.add(month.get("month").asString()));
		return found;
	}

	private JsonNode monthOf(JsonNode comparison, String month) {
		for (JsonNode entry : comparison.get("months")) {
			if (entry.get("month").asString().equals(month)) {
				return entry;
			}
		}
		return null;
	}

	@Test
	void givesEachMonthsTotalWithTheChangeFromTheMonthBeforeOldestFirst() throws Exception {
		long a = createMaterial("Zz Test Compare A", Map.of());
		long b = createMaterial("Zz Test Compare B", Map.of());
		buyOn(a, "2025-01-01", "60.00");
		buyOn(a, "2025-01-31", "40.00");
		buyOn(a, "2025-02-10", "100.00");
		buyOn(b, "2025-02-11", "50.00");
		buyOn(b, "2025-04-05", "300.00");

		JsonNode comparison = compare("2025-02", "2025-04");

		assertThat(comparison.propertyNames()).containsExactlyInAnyOrder("title", "months");
		assertThat(comparison.get("title").asString()).isEqualTo("Raw material purchase expenditure");
		assertThat(monthsIn(comparison)).containsExactly("2025-02", "2025-03", "2025-04");
		JsonNode february = monthOf(comparison, "2025-02");
		assertThat(february.propertyNames()).containsExactlyInAnyOrder("month", "total", "changeFromPrevious", "changePercent");
		assertThat(february.get("total").asString()).isEqualTo("150.00");
		assertThat(february.get("changeFromPrevious").asString()).isEqualTo("50.00");
		assertThat(february.get("changePercent").asString()).isEqualTo("50.0");
		JsonNode march = monthOf(comparison, "2025-03");
		assertThat(march.get("total").asString()).isEqualTo("0.00");
		assertThat(march.get("changeFromPrevious").asString()).isEqualTo("-150.00");
		assertThat(march.get("changePercent").asString()).isEqualTo("-100.0");
		JsonNode april = monthOf(comparison, "2025-04");
		assertThat(april.get("total").asString()).isEqualTo("300.00");
		assertThat(april.get("changeFromPrevious").asString()).isEqualTo("300.00");
	}

	@Test
	void thereIsNoPercentWhenTheMonthBeforeSpentNothing() throws Exception {
		long material = createMaterial("Zz Test No percent", Map.of());
		buyOn(material, "2025-04-05", "300.00");

		JsonNode comparison = compare("2025-03", "2025-04");

		JsonNode march = monthOf(comparison, "2025-03");
		assertThat(march.get("total").asString()).isEqualTo("0.00");
		assertThat(march.get("changeFromPrevious").asString()).isEqualTo("0.00");
		assertThat(march.has("changePercent")).isFalse();
		assertThat(monthOf(comparison, "2025-04").has("changePercent")).isFalse();
	}

	@Test
	void thePercentIsRoundedHalfUpToOneDecimalAndCanBeNegative() throws Exception {
		long material = createMaterial("Zz Test Percent", Map.of());
		buyOn(material, "2025-01-10", "300.00");
		buyOn(material, "2025-02-10", "401.00");
		buyOn(material, "2025-03-10", "200.00");

		JsonNode comparison = compare("2025-02", "2025-03");

		assertThat(monthOf(comparison, "2025-02").get("changePercent").asString()).isEqualTo("33.7");
		assertThat(monthOf(comparison, "2025-03").get("changeFromPrevious").asString()).isEqualTo("-201.00");
		assertThat(monthOf(comparison, "2025-03").get("changePercent").asString()).isEqualTo("-50.1");
	}

	@Test
	void aRangeOfOneMonthIsFine() throws Exception {
		long material = createMaterial("Zz Test One month", Map.of());
		buyOn(material, "2025-03-10", "80.00");

		JsonNode comparison = compare("2025-03", "2025-03");

		assertThat(monthsIn(comparison)).containsExactly("2025-03");
		assertThat(comparison.get("months").get(0).get("total").asString()).isEqualTo("80.00");
	}

	@Test
	void aRangeCanCrossAYearAndTheDecemberBeforeItsFirstJanuaryCounts() throws Exception {
		long material = createMaterial("Zz Test Cross year", Map.of());
		buyOn(material, "2024-12-10", "60.00");
		buyOn(material, "2025-01-10", "90.00");

		JsonNode comparison = compare("2025-01", "2025-02");

		assertThat(monthsIn(comparison)).containsExactly("2025-01", "2025-02");
		assertThat(monthOf(comparison, "2025-01").get("changeFromPrevious").asString()).isEqualTo("30.00");
		assertThat(monthOf(comparison, "2025-02").get("changeFromPrevious").asString()).isEqualTo("-90.00");
	}

	@Test
	void twentyFourMonthsIsTheMostAndEveryOneIsThere() throws Exception {
		JsonNode comparison = compare("2023-01", "2024-12");

		assertThat(comparison.get("months")).hasSize(24);
		assertThat(monthsIn(comparison).get(0)).isEqualTo("2023-01");
		assertThat(monthsIn(comparison).get(23)).isEqualTo("2024-12");
		comparison.get("months").forEach(month -> assertThat(month.get("total").asString()).isEqualTo("0.00"));
	}

	@Test
	void aRangeThatIsMissingBackwardsTooLongOrNotMonthsIs400() throws Exception {
		List<String> bad = List.of(
				"", "?from=2025-01", "?to=2025-03", "?from=2025-03&to=2025-01", "?from=2023-01&to=2025-01",
				"?from=January&to=2025-03", "?from=2025-01&to=2025-13", "?from=2025-01&to=", "?from=&to=2025-03");
		for (String query : bad) {
			Reply reply = ownerGet(COMPARE + query);

			assertThat(reply.status()).as(query).isEqualTo(400);
		}
		assertThat(fieldsIn(body(ownerGet(COMPARE + "?from=2025-03&to=2025-01")))).containsExactly("to");
		assertThat(fieldsIn(body(ownerGet(COMPARE + "?from=2023-01&to=2025-01")))).containsExactly("to");
		assertThat(fieldsIn(body(ownerGet(COMPARE + "?from=January&to=2025-03")))).containsExactly("from");
		assertThat(fieldsIn(body(ownerGet(COMPARE + "?from=2025-01&to=2025-13")))).containsExactly("to");
	}
}
