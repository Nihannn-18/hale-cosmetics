package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

// GET /admin/overview/best-sellers: what sold best in a month, from the lines of the live invoices raised in it, by the name copied onto
// the line (R7), the biggest amount first. The tests use March 2020, which no other test uses.
class BestSellersTests extends OverviewTestBase {

	private static final String BEST = "/best-sellers?month=2020-03";

	private long invoiceOn(String date, long orderOrAppointmentInvoice) {
		issuedOn(orderOrAppointmentInvoice, date);
		return orderOrAppointmentInvoice;
	}

	@Test
	void ranksTheLinesByAmountAndSaysWhetherEachWasAProductOrATreatment() throws Exception {
		invoiceOn("2020-03-02", invoiceFor(order("CONFIRMED", "0.00", item("Zz Test Serum", "2000.00", 3), item("Zz Test Soap", "400.00", 1))));
		invoiceOn("2020-03-09", invoiceForAppointment(treatment("COMPLETED", service("Zz Test Facial", "7500.00", "TREATMENT"))));

		JsonNode best = overview(BEST);

		assertThat(keysOf(best)).containsExactlyInAnyOrder("month", "items");
		assertThat(best.get("month").asString()).isEqualTo("2020-03");
		List<String> names = names(best);
		assertThat(names).containsExactly("Zz Test Facial", "Zz Test Serum", "Zz Test Soap");
		JsonNode facial = best.get("items").get(0);
		assertThat(keysOf(facial)).containsExactlyInAnyOrder("name", "kind", "quantity", "amount");
		assertThat(facial.get("kind").asString()).isEqualTo("TREATMENT");
		assertThat(facial.get("amount").asString()).isEqualTo("7500.00");
		JsonNode serum = best.get("items").get(1);
		assertThat(serum.get("kind").asString()).isEqualTo("PRODUCT");
		assertThat(serum.get("quantity").asLong()).isEqualTo(3);
		assertThat(new BigDecimal(serum.get("amount").asString())).isEqualByComparingTo("6000.00");
	}

	@Test
	void addsTheSameNameUpAcrossInvoices() throws Exception {
		invoiceOn("2020-03-03", invoiceFor(order("CONFIRMED", "0.00", item("Zz Test Cream", "1000.00", 2))));
		invoiceOn("2020-03-20", invoiceFor(order("CONFIRMED", "0.00", item("Zz Test Cream", "1000.00", 5))));

		JsonNode cream = overview(BEST).get("items").get(0);

		assertThat(cream.get("name").asString()).isEqualTo("Zz Test Cream");
		assertThat(cream.get("quantity").asLong()).isEqualTo(7);
		assertThat(new BigDecimal(cream.get("amount").asString())).isEqualByComparingTo("7000.00");
	}

	@Test
	void leavesOutVoidInvoicesTheDeliveryFeeAndOtherMonths() throws Exception {
		invoiceOn("2020-03-04", invoiceFor(order("CONFIRMED", "450.00", item("Zz Test Kept", "100.00", 1))));
		long voided = invoiceOn("2020-03-05", invoiceFor(order("CONFIRMED", "0.00", item("Zz Test Voided", "9000.00", 1))));
		voidInvoice(voided, "Wrong order");
		invoiceOn("2020-04-01", invoiceFor(order("CONFIRMED", "0.00", item("Zz Test April", "9000.00", 1))));
		invoiceOn("2020-02-29", invoiceFor(order("CONFIRMED", "0.00", item("Zz Test February", "9000.00", 1))));

		List<String> names = names(overview(BEST));

		assertThat(names).containsExactly("Zz Test Kept");
		assertThat(names).doesNotContain("Delivery", "Zz Test Voided", "Zz Test April", "Zz Test February");
	}

	@Test
	void aMonthWithNothingSoldIsAnEmptyList() throws Exception {
		JsonNode best = overview("/best-sellers?month=2020-11");

		assertThat(best.get("items")).isEmpty();
	}

	@Test
	void bringsFiveByDefaultAndAsManyAsAskedUpToTen() throws Exception {
		for (int index = 1; index <= 12; index++) {
			invoiceOn("2020-03-10", invoiceFor(order("CONFIRMED", "0.00", item("Zz Test Line " + String.format("%02d", index), index * 100 + ".00", 1))));
		}

		assertThat(overview(BEST).get("items")).hasSize(5);
		assertThat(overview(BEST + "&size=3").get("items")).hasSize(3);
		assertThat(overview(BEST + "&size=10").get("items")).hasSize(10);
		assertThat(names(overview(BEST + "&size=3"))).containsExactly("Zz Test Line 12", "Zz Test Line 11", "Zz Test Line 10");
	}

	@Test
	void aMonthOrSizeThatIsNotValidIsToldAndNotGuessed() throws Exception {
		for (String query : List.of("?month=2020-13", "?month=2020-3", "?month=March", "?month=2020-03&size=0", "?month=2020-03&size=11", "?size=abc")) {
			assertThat(ownerGet(OVERVIEW + "/best-sellers" + query).status()).as(query).isEqualTo(400);
		}
	}

	@Test
	void leftOutTheMonthIsTheCurrentOne() throws Exception {
		assertThat(overview("/best-sellers").get("month").asString()).isEqualTo(java.time.YearMonth.from(todayInColombo()).toString());
	}

	private static List<String> names(JsonNode best) {
		return referencesIn(best.get("items"), "name");
	}

}
