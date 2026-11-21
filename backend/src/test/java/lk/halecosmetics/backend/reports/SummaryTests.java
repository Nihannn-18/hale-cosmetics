package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// GET /admin/summary (A17): the counts behind the dashboard's "Needs your attention" tiles. Counts only, computed from the tables
// themselves: no profit or cost figure appears (rule R6). Every test reads the summary before and after, because the database also
// holds rows from other tests.
class SummaryTests extends SummaryTestBase {

	// --- the shape ---------------------------------------------------------------------------------------------------------------

	@Test
	void holdsTheFiveFiguresOfTheTilesAndNothingElse() throws Exception {
		JsonNode summary = summary();

		assertThat(keysOf(summary)).containsExactlyInAnyOrder("appointmentsAwaitingConfirmation", "ordersAwaitingConfirmation", "lowStockMaterials",
				"unpaidInvoices", "todaysConfirmedAppointments");
		assertThat(keysOf(summary.get("unpaidInvoices"))).containsExactlyInAnyOrder("count", "amountOutstanding");
	}

	@Test
	void countsAreWholeNumbersAndTheAmountIsMoneyWithTwoDecimals() throws Exception {
		JsonNode summary = summary();

		for (String name : List.of("appointmentsAwaitingConfirmation", "ordersAwaitingConfirmation", "lowStockMaterials", "todaysConfirmedAppointments")) {
			assertThat(summary.get(name).isIntegralNumber()).as(name).isTrue();
			assertThat(summary.get(name).asLong()).as(name).isGreaterThanOrEqualTo(0);
		}
		assertThat(summary.get("unpaidInvoices").get("count").isIntegralNumber()).isTrue();
		assertThat(outstanding(summary)).matches("\\d+\\.\\d{2}");
	}

	@Test
	void showsNoProfitOrCostFigure() throws Exception {
		String whole = ownerGet(SUMMARY).body().toLowerCase();

		for (String word : List.of("profit", "cost", "margin", "revenue", "sales", "expenditure")) {
			assertThat(whole).as(word).doesNotContain(word);
		}
	}

	// --- appointments awaiting confirmation --------------------------------------------------------------------------------------

	@Test
	void countsEveryRequestedAppointmentAndNoOtherStatus() throws Exception {
		long before = count(summary(), "appointmentsAwaitingConfirmation");

		appointment(customer(), "REQUESTED", "CONSULTATION", null);
		appointment(customer(), "REQUESTED", "TREATMENT", service("Zz Test Summary Peel", "1500.00", "TREATMENT"));
		for (String status : List.of("CONFIRMED", "COMPLETED", "REJECTED", "CANCELLED")) {
			appointment(customer(), status, "CONSULTATION", null);
		}

		assertThat(count(summary(), "appointmentsAwaitingConfirmation") - before).isEqualTo(2);
	}

	@Test
	void anAppointmentLeavesTheCountOnceItIsConfirmed() throws Exception {
		long appointment = appointment(customer(), "REQUESTED", "CONSULTATION", null);
		long waiting = count(summary(), "appointmentsAwaitingConfirmation");

		jdbc.update("UPDATE appointments SET status = 'REJECTED' WHERE id = ?", appointment);

		assertThat(count(summary(), "appointmentsAwaitingConfirmation")).isEqualTo(waiting - 1);
	}

	// --- orders awaiting confirmation --------------------------------------------------------------------------------------------

	@Test
	void countsEveryPlacedOrderAndNoOtherStatus() throws Exception {
		long before = count(summary(), "ordersAwaitingConfirmation");

		anOrder("PLACED");
		anOrder("PLACED");
		anOrder("PLACED");
		for (String status : List.of("CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED")) {
			anOrder(status);
		}

		assertThat(count(summary(), "ordersAwaitingConfirmation") - before).isEqualTo(3);
	}

	// --- low stock ---------------------------------------------------------------------------------------------------------------

	@Test
	void countsTheActiveMaterialsAtOrBelowTheirMinimum() throws Exception {
		long before = count(summary(), "lowStockMaterials");

		material("Zz Test Summary Below", "50", "100", true);
		material("Zz Test Summary Exactly", "100", "100", true);
		material("Zz Test Summary Empty", "0", "0", true);
		material("Zz Test Summary Plenty", "101", "100", true);
		material("Zz Test Summary Off", "1", "100", false);

		assertThat(count(summary(), "lowStockMaterials") - before).isEqualTo(3);
	}

	@Test
	void isTheSameCountTheLowStockListHas() throws Exception {
		material("Zz Test Summary Listed", "5", "10", true);
		material("Zz Test Summary Unlisted", "50", "10", true);

		JsonNode list = body(ownerGet("/api/v1/admin/materials/low-stock"));

		assertThat(count(summary(), "lowStockMaterials")).isEqualTo(list.size());
	}

	@Test
	void aMaterialLeavesTheCountOnceItIsBoughtAbovePlentyAgain() throws Exception {
		long material = material("Zz Test Summary Restocked", "5", "10", true);
		long low = count(summary(), "lowStockMaterials");

		jdbc.update("UPDATE raw_materials SET current_stock = 500 WHERE id = ?", material);

		assertThat(count(summary(), "lowStockMaterials")).isEqualTo(low - 1);
	}

	// --- unpaid invoices (rule R4) -----------------------------------------------------------------------------------------------

	// With no invoices at all nothing is owed: the count is 0 and the amount is "0.00" (money always has its two decimals), not null.
	@Test
	void anEmptyShopOwesNothing() throws Exception {
		jdbc.update("DELETE FROM payments");
		jdbc.update("DELETE FROM invoice_lines");
		jdbc.update("DELETE FROM invoices");

		JsonNode summary = summary();

		assertThat(unpaidCount(summary)).isZero();
		assertThat(outstanding(summary)).isEqualTo("0.00");
	}

	@Test
	void aNewInvoiceIsOutstandingInFull() throws Exception {
		JsonNode before = summary();

		invoiceFor(anOrder("CONFIRMED"));

		JsonNode after = summary();
		assertThat(unpaidCount(after) - unpaidCount(before)).isEqualTo(1);
		assertThat(new BigDecimal(outstanding(after)).subtract(new BigDecimal(outstanding(before)))).isEqualByComparingTo("2000.00");
	}

	@Test
	void aPartPaymentLeavesTheInvoiceCountedForWhatIsStillOwed() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		JsonNode unpaid = summary();

		pay(invoice, "CASH", "500.00");

		JsonNode partly = summary();
		assertThat(unpaidCount(partly)).as("a partly paid invoice is still owed").isEqualTo(unpaidCount(unpaid));
		assertThat(new BigDecimal(outstanding(unpaid)).subtract(new BigDecimal(outstanding(partly)))).isEqualByComparingTo("500.00");
	}

	@Test
	void aPaidInvoiceIsNoLongerCounted() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		pay(invoice, "CASH", "500.00");
		JsonNode partly = summary();

		pay(invoice, "BANK_TRANSFER", "1500.00");

		JsonNode paid = summary();
		assertThat(unpaidCount(partly) - unpaidCount(paid)).isEqualTo(1);
		assertThat(new BigDecimal(outstanding(partly)).subtract(new BigDecimal(outstanding(paid)))).isEqualByComparingTo("1500.00");
	}

	@Test
	void aVoidInvoiceOwesNothingWhateverItHadPaid() throws Exception {
		long untouched = invoiceFor(anOrder("CONFIRMED"));
		long partly = invoiceFor(anOrder("CONFIRMED"));
		pay(partly, "CASH", "500.00");
		JsonNode before = summary();

		assertThat(voidInvoice(untouched, "Wrong order").status()).isEqualTo(200);
		assertThat(voidInvoice(partly, "Wrong customer").status()).isEqualTo(200);

		JsonNode after = summary();
		assertThat(unpaidCount(before) - unpaidCount(after)).isEqualTo(2);
		assertThat(new BigDecimal(outstanding(before)).subtract(new BigDecimal(outstanding(after)))).as("2000 + the 1500 still owed on the other")
				.isEqualByComparingTo("3500.00");
	}

	@Test
	void theAmountIsTheSumOfWhatEveryLiveInvoiceStillOwes() throws Exception {
		JsonNode before = summary();
		long first = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 3)));
		long second = invoiceFor(order("CONFIRMED", "450.00", item("Pimple Care Cream", "3000.50", 1)));
		long third = invoiceFor(anOrder("CONFIRMED"));
		pay(first, "CASH", "1234.56");
		pay(third, "CASH", "2000.00");
		assertThat(second).isPositive();

		JsonNode after = summary();

		// 6000.00 - 1234.56 owed on the first, 3450.50 on the second, nothing on the third (paid in full).
		assertThat(unpaidCount(after) - unpaidCount(before)).isEqualTo(2);
		assertThat(new BigDecimal(outstanding(after)).subtract(new BigDecimal(outstanding(before)))).isEqualByComparingTo("8215.94");
	}

	@Test
	void anInvoiceOfAnAppointmentCountsToo() throws Exception {
		JsonNode before = summary();

		invoiceForAppointment(treatment("COMPLETED", service("Zz Test Summary Facial", "4000.00", "TREATMENT")));

		JsonNode after = summary();
		assertThat(unpaidCount(after) - unpaidCount(before)).isEqualTo(1);
		assertThat(new BigDecimal(outstanding(after)).subtract(new BigDecimal(outstanding(before)))).isEqualByComparingTo("4000.00");
	}

	@Test
	void anInvoiceIsNotCountedAgainBecauseItHasManyPaymentsOrLines() throws Exception {
		JsonNode before = summary();
		long invoice = invoiceFor(order("CONFIRMED", "450.00", item("A", "100.00", 1), item("B", "200.00", 1), item("C", "300.00", 1)));
		for (int index = 0; index < 4; index++) {
			pay(invoice, "CASH", "10.00");
		}

		JsonNode after = summary();

		assertThat(unpaidCount(after) - unpaidCount(before)).isEqualTo(1);
		assertThat(new BigDecimal(outstanding(after)).subtract(new BigDecimal(outstanding(before)))).isEqualByComparingTo("1010.00");
	}

	// --- today's confirmed appointments ------------------------------------------------------------------------------------------

	@Test
	void countsTheConfirmedAppointmentsOfTodayInColombo() throws Exception {
		long before = count(summary(), "todaysConfirmedAppointments");

		appointmentAt(customer(), "CONFIRMED", colomboAt(0, 10, 0), 30);
		appointmentAt(customer(), "CONFIRMED", colomboAt(0, 14, 0), 45);
		appointmentAt(customer(), "CONFIRMED", colomboAt(1, 10, 0), 30);
		appointmentAt(customer(), "CONFIRMED", colomboAt(-1, 10, 0), 30);

		assertThat(count(summary(), "todaysConfirmedAppointments") - before).isEqualTo(2);
	}

	@Test
	void theDayIsColomboNotUtc() throws Exception {
		long before = count(summary(), "todaysConfirmedAppointments");

		// 00:00 and 23:30 on today's date in Colombo: in UTC the first is the evening of the day before, and both count.
		appointmentAt(customer(), "CONFIRMED", colomboAt(0, 0, 0), 30);
		appointmentAt(customer(), "CONFIRMED", colomboAt(0, 23, 30), 25);

		assertThat(count(summary(), "todaysConfirmedAppointments") - before).isEqualTo(2);
	}

	@Test
	void anAppointmentThatEndedAtMidnightOrStartsAtMidnightTomorrowIsNotToday() throws Exception {
		long before = count(summary(), "todaysConfirmedAppointments");

		appointmentAt(customer(), "CONFIRMED", colomboAt(-1, 23, 30), 30);
		appointmentAt(customer(), "CONFIRMED", colomboAt(1, 0, 0), 30);

		assertThat(count(summary(), "todaysConfirmedAppointments")).isEqualTo(before);
	}

	@Test
	void anAppointmentThatRunsPastMidnightCountsOnBothDaysAsTheCalendarShowsIt() throws Exception {
		long before = count(summary(), "todaysConfirmedAppointments");

		appointmentAt(customer(), "CONFIRMED", colomboAt(0, 23, 45), 30);
		appointmentAt(customer(), "CONFIRMED", colomboAt(-1, 23, 45), 30);

		assertThat(count(summary(), "todaysConfirmedAppointments") - before).isEqualTo(2);
	}

	@Test
	void onlyAConfirmedAppointmentCountsNotARequestOrACompletedOne() throws Exception {
		long before = count(summary(), "todaysConfirmedAppointments");

		appointmentAt(customer(), "REQUESTED", colomboAt(0, 9, 0), 30);
		appointmentAt(customer(), "COMPLETED", colomboAt(0, 11, 0), 30);
		appointmentAt(customer(), "CANCELLED", colomboAt(0, 12, 0), 30);
		appointmentAt(customer(), "CONFIRMED", colomboAt(0, 13, 0), 30);

		assertThat(count(summary(), "todaysConfirmedAppointments") - before).isEqualTo(1);
	}

	@Test
	void isTheSameCountTheCalendarHasForToday() throws Exception {
		appointmentAt(customer(), "CONFIRMED", colomboAt(0, 10, 0), 30);
		appointmentAt(customer(), "CONFIRMED", colomboAt(0, 23, 15), 30);
		appointmentAt(customer(), "CONFIRMED", colomboAt(-1, 23, 45), 30);
		appointmentAt(customer(), "CONFIRMED", colomboAt(1, 0, 0), 30);

		Reply calendar = ownerGet("/api/v1/admin/calendar?from=" + instant(colomboAt(0, 0, 0)) + "&to=" + instant(colomboAt(1, 0, 0)));

		assertThat(calendar.status()).as(calendar.body()).isEqualTo(200);
		assertThat(count(summary(), "todaysConfirmedAppointments")).isEqualTo(body(calendar).size());
	}

	// --- it reads, never writes --------------------------------------------------------------------------------------------------

	@Test
	void askingChangesNothing() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		Map<String, Object> before = row(invoice);
		int orders = jdbc.queryForObject("SELECT count(*) FROM orders", Integer.class);

		summary();
		summary();

		assertThat(row(invoice)).isEqualTo(before);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM orders", Integer.class)).isEqualTo(orders);
	}

	private static List<String> keysOf(JsonNode object) {
		return new ArrayList<>(object.propertyNames());
	}

}
