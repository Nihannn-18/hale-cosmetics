package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

// GET /admin/overview/sales: what the shop has sold, month by month, split into products and treatments. Sales are the totals of the
// live invoices by the day they were raised (R4: an invoice is a sale, not a payment, so what was received is read from the payments),
// the totals are the ones stored on the invoices (R7), and there is no profit figure (R6). The tests that need a fixed month use the
// year 2020, which no other test uses.
class SalesTests extends OverviewTestBase {

	private static final String SALES = "/sales";

	private static JsonNode month(JsonNode sales, String key) {
		for (JsonNode month : sales.get("months")) {
			if (month.get("month").asString().equals(key)) {
				return month;
			}
		}
		throw new AssertionError("no month " + key);
	}

	private static BigDecimal money(JsonNode node, String field) {
		return new BigDecimal(node.get(field).asString());
	}

	// --- the shape ---------------------------------------------------------------------------------------------------------------

	@Test
	void holdsTheTwelveMonthsOfTheYearAndThisMonthAndLast() throws Exception {
		JsonNode sales = overview(SALES);

		assertThat(keysOf(sales)).containsExactlyInAnyOrder("year", "months", "thisMonth", "lastMonth");
		assertThat(sales.get("year").asInt()).isEqualTo(todayInColombo().getYear());
		assertThat(sales.get("months")).hasSize(12);
		assertThat(sales.get("months").get(0).get("month").asString()).isEqualTo(todayInColombo().getYear() + "-01");
		assertThat(sales.get("months").get(11).get("month").asString()).isEqualTo(todayInColombo().getYear() + "-12");
		assertThat(keysOf(sales.get("months").get(0))).containsExactlyInAnyOrder("month", "products", "treatments", "total", "received");
		assertThat(sales.get("thisMonth").get("month").asString()).isEqualTo(YearMonth.from(todayInColombo()).toString());
		assertThat(sales.get("lastMonth").get("month").asString()).isEqualTo(YearMonth.from(todayInColombo()).minusMonths(1).toString());
	}

	@Test
	void moneyIsAlwaysAStringWithTwoDecimals() throws Exception {
		for (JsonNode month : overview(SALES + "?year=2020").get("months")) {
			for (String field : List.of("products", "treatments", "total", "received")) {
				assertThat(month.get(field).isString()).as(field).isTrue();
				assertThat(month.get(field).asString()).as(field).matches("\\d+\\.\\d{2}");
			}
		}
	}

	@Test
	void aYearWithNothingSoldIsTwelveMonthsOfNothing() throws Exception {
		JsonNode sales = overview(SALES + "?year=2020");

		assertThat(sales.get("year").asInt()).isEqualTo(2020);
		for (JsonNode month : sales.get("months")) {
			assertThat(month.get("total").asString()).isEqualTo("0.00");
			assertThat(month.get("received").asString()).isEqualTo("0.00");
		}
	}

	// --- products and treatments -------------------------------------------------------------------------------------------------

	@Test
	void splitsWhatWasSoldIntoProductsAndTreatmentsByTheDayTheInvoiceWasRaised() throws Exception {
		long order = invoiceFor(order("CONFIRMED", "450.00", item("Alpha Arbutin Serum", "2000.00", 1)));
		long treatment = invoiceForAppointment(treatment("COMPLETED", service("Zz Test Sales Peel", "1500.00", "TREATMENT")));
		long consultation = invoiceForAppointment(consultation("COMPLETED", service("Zz Test Sales Consult", "500.00", "CONSULTATION")));
		long april = invoiceFor(order("CONFIRMED", "0.00", item("Pimple Care Cream", "3000.50", 1)));
		issuedOn(order, "2020-03-05");
		issuedOn(treatment, "2020-03-15");
		issuedOn(consultation, "2020-03-31");
		issuedOn(april, "2020-04-01");

		JsonNode sales = overview(SALES + "?year=2020");

		JsonNode march = month(sales, "2020-03");
		assertThat(money(march, "products")).isEqualByComparingTo("2450.00");
		assertThat(money(march, "treatments")).as("a treatment and a consultation").isEqualByComparingTo("2000.00");
		assertThat(money(march, "total")).isEqualByComparingTo("4450.00");
		assertThat(money(month(sales, "2020-04"), "total")).isEqualByComparingTo("3000.50");
		assertThat(money(month(sales, "2020-02"), "total")).isEqualByComparingTo("0.00");
	}

	@Test
	void countsTheTotalStoredOnTheInvoiceAfterItsDiscountAndNotTheSubtotal() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 2)));
		jdbc.update("UPDATE invoices SET discount = 500, total = subtotal - 500 WHERE id = ?", invoice);
		issuedOn(invoice, "2020-05-10");

		assertThat(money(month(overview(SALES + "?year=2020"), "2020-05"), "products")).isEqualByComparingTo("3500.00");
	}

	@Test
	void aVoidInvoiceIsNotASale() throws Exception {
		long kept = invoiceFor(anOrder("CONFIRMED"));
		long voided = invoiceFor(anOrder("CONFIRMED"));
		issuedOn(kept, "2020-06-10");
		issuedOn(voided, "2020-06-11");
		voidInvoice(voided, "Wrong order");

		assertThat(money(month(overview(SALES + "?year=2020"), "2020-06"), "total")).isEqualByComparingTo("2000.00");
	}

	// --- received (rule R4) ------------------------------------------------------------------------------------------------------

	@Test
	void anInvoiceIsASaleBeforeItIsPaidAndReceivedIsWhatWasRecordedAsPaidByTheDayItWasPaid() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		issuedOn(invoice, "2020-07-20");

		JsonNode unpaid = overview(SALES + "?year=2020");
		assertThat(money(month(unpaid, "2020-07"), "total")).as("a sale as soon as it is invoiced").isEqualByComparingTo("2000.00");
		assertThat(money(month(unpaid, "2020-07"), "received")).as("but nothing is received").isEqualByComparingTo("0.00");

		payment(invoice, "CASH", "500.00", "2020-07-25", null);
		payment(invoice, "BANK_TRANSFER", "1500.00", "2020-08-02", "TRX1");

		JsonNode paid = overview(SALES + "?year=2020");
		assertThat(money(month(paid, "2020-07"), "received")).isEqualByComparingTo("500.00");
		assertThat(money(month(paid, "2020-08"), "received")).as("the rest came in August").isEqualByComparingTo("1500.00");
		assertThat(money(month(paid, "2020-07"), "total")).as("the sale stays in July").isEqualByComparingTo("2000.00");
		assertThat(money(month(paid, "2020-08"), "total")).isEqualByComparingTo("0.00");
	}

	@Test
	void whatWasPaidOnAVoidInvoiceIsNotCountedAsReceivedAgain() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		issuedOn(invoice, "2020-09-01");
		payment(invoice, "CASH", "700.00", "2020-09-02", null);
		markVoid(invoice, "Wrong customer");

		JsonNode september = month(overview(SALES + "?year=2020"), "2020-09");

		assertThat(money(september, "received")).isEqualByComparingTo("0.00");
		assertThat(money(september, "total")).isEqualByComparingTo("0.00");
	}

	// --- this month and last month -----------------------------------------------------------------------------------------------

	@Test
	void thisMonthAndLastMonthAreTheCurrentOnesWhateverYearIsAskedFor() throws Exception {
		JsonNode before = overview(SALES + "?year=2020");
		long thisMonth = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));
		long lastMonth = invoiceForAppointment(treatment("COMPLETED", service("Zz Test Sales Recent", "1500.00", "TREATMENT")));
		LocalDate today = todayInColombo();
		issuedOn(thisMonth, today.toString());
		issuedOn(lastMonth, today.withDayOfMonth(1).minusDays(1).toString());
		payment(thisMonth, "CASH", "600.00", today.toString(), null);

		JsonNode after = overview(SALES + "?year=2020");
		JsonNode reference = overview(SALES);

		assertThat(after.get("thisMonth")).isEqualTo(reference.get("thisMonth"));
		assertThat(money(after.get("thisMonth"), "products").subtract(money(before.get("thisMonth"), "products"))).isEqualByComparingTo("2000.00");
		assertThat(money(after.get("thisMonth"), "received").subtract(money(before.get("thisMonth"), "received"))).isEqualByComparingTo("600.00");
		assertThat(money(after.get("lastMonth"), "treatments").subtract(money(before.get("lastMonth"), "treatments"))).isEqualByComparingTo("1500.00");
	}

	@Test
	void anInvoiceRaisedToday_isInTheCurrentYearsMonthToo() throws Exception {
		String key = YearMonth.from(todayInColombo()).toString();
		BigDecimal before = money(month(overview(SALES), key), "total");
		issuedOn(invoiceFor(anOrder("CONFIRMED")), todayInColombo().toString());

		assertThat(money(month(overview(SALES), key), "total").subtract(before)).isEqualByComparingTo("2000.00");
	}

	// --- asking -------------------------------------------------------------------------------------------------------------------

	@Test
	void aYearOutsideTheRangeOrNotANumberIsToldAndNotGuessed() throws Exception {
		for (String year : List.of("1999", "2101", "abc", "20.5")) {
			assertThat(ownerGet(OVERVIEW + SALES + "?year=" + year).status()).as(year).isEqualTo(400);
		}
	}

	@Test
	void showsNoProfitCostOrUsageFigure() throws Exception {
		String whole = ownerGet(OVERVIEW + SALES).body().toLowerCase();

		for (String word : List.of("profit", "margin", "cost", "cogs", "usage", "expenditure", "net", "gross")) {
			assertThat(whole).as(word).doesNotContain("\"" + word);
		}
	}

}
