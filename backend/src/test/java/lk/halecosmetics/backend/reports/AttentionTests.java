package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

// GET /admin/overview/attention: what needs the owner now. Eight groups, each with how many there are in all and the first five, the one
// that has waited longest first. Every group is read from the tables themselves, so it is exactly what the lists show.
class AttentionTests extends OverviewTestBase {

	private static final String ATTENTION = "/attention";
	private static final List<String> GROUPS = List.of("appointmentRequests", "ordersToConfirm", "appointmentsToComplete", "ordersInProgress",
			"unpaidInvoices", "notInvoiced", "lowMaterials", "outOfStockProducts");

	// The one seed product a test switches off the shop or out of stock, put back as it was.
	private Long touchedProduct;
	private boolean wasInStock;
	private boolean wasActive;

	@AfterEach
	void putTheProductBack() {
		if (touchedProduct != null) {
			jdbc.update("UPDATE products SET in_stock = ?, active = ? WHERE id = ?", wasInStock, wasActive, touchedProduct);
		}
	}

	// --- the shape ---------------------------------------------------------------------------------------------------------------

	@Test
	void holdsTheEightGroupsAndNothingElse() throws Exception {
		JsonNode attention = overview(ATTENTION);

		assertThat(keysOf(attention)).containsExactlyInAnyOrderElementsOf(GROUPS);
		for (String group : GROUPS) {
			assertThat(attention.get(group).get("count").isIntegralNumber()).as(group).isTrue();
			assertThat(attention.get(group).get("items").isArray()).as(group).isTrue();
			assertThat(attention.get(group).get("items").size()).as(group).isLessThanOrEqualTo(5);
		}
		assertThat(keysOf(attention.get("unpaidInvoices"))).containsExactlyInAnyOrder("count", "amountOutstanding", "items");
		assertThat(attention.get("unpaidInvoices").get("amountOutstanding").asString()).matches("\\d+\\.\\d{2}");
	}

	@Test
	void showsNoProfitOrCostFigure() throws Exception {
		String whole = ownerGet(OVERVIEW + ATTENTION).body().toLowerCase();

		for (String word : List.of("profit", "margin", "revenue", "income", "cogs", "expenditure")) {
			assertThat(whole).as(word).doesNotContain(word);
		}
	}

	// --- appointment requests ----------------------------------------------------------------------------------------------------

	@Test
	void listsTheRequestsTheLongestWaitingFirstAndCountsOnlyRequested() throws Exception {
		long before = groupCount(overview(ATTENTION), "appointmentRequests");
		long newer = appointment(customer("Zz Test Newer"), "REQUESTED", "CONSULTATION", null);
		long older = appointment(customer("Zz Test Older"), "REQUESTED", "TREATMENT", service("Zz Test Peel", "1500.00", "TREATMENT"));
		appointment(customer(), "CONFIRMED", "CONSULTATION", null);
		appointment(customer(), "REJECTED", "CONSULTATION", null);
		createdAt("appointments", older, "1990-01-01T00:00:00Z");
		createdAt("appointments", newer, "1990-01-02T00:00:00Z");

		JsonNode group = overview(ATTENTION).get("appointmentRequests");

		assertThat(group.get("count").asLong() - before).isEqualTo(2);
		assertThat(referencesIn(group.get("items"), "refNo").subList(0, 2)).containsExactly(refOf(older), refOf(newer));
		JsonNode first = group.get("items").get(0);
		assertThat(keysOf(first)).containsExactlyInAnyOrder("id", "refNo", "customerName", "type", "serviceName", "requestedStart", "waitingSince");
		assertThat(first.get("customerName").asString()).isEqualTo("Zz Test Older");
		assertThat(first.get("type").asString()).isEqualTo("TREATMENT");
		assertThat(first.get("serviceName").asString()).isEqualTo("Zz Test Peel");
		assertThat(first.get("waitingSince").asString()).startsWith("1990-01-01");
	}

	@Test
	void bringsAtMostFiveWhateverThereAreAndSaysHowManyThereAreInAll() throws Exception {
		long before = groupCount(overview(ATTENTION), "appointmentRequests");
		for (int index = 0; index < 7; index++) {
			createdAt("appointments", appointment(customer(), "REQUESTED", "CONSULTATION", null), "1990-02-0" + (index + 1) + "T00:00:00Z");
		}

		JsonNode group = overview(ATTENTION).get("appointmentRequests");

		assertThat(group.get("count").asLong() - before).isEqualTo(7);
		assertThat(group.get("items")).hasSize(5);
	}

	@Test
	void aRequestLeavesOnceItIsAnswered() throws Exception {
		long request = appointment(customer(), "REQUESTED", "CONSULTATION", null);
		createdAt("appointments", request, "1990-03-01T00:00:00Z");
		long waiting = groupCount(overview(ATTENTION), "appointmentRequests");

		jdbc.update("UPDATE appointments SET status = 'REJECTED' WHERE id = ?", request);

		assertThat(groupCount(overview(ATTENTION), "appointmentRequests")).isEqualTo(waiting - 1);
	}

	// --- new orders --------------------------------------------------------------------------------------------------------------

	@Test
	void listsThePlacedOrdersTheLongestWaitingFirstWithWhatTheyComeTo() throws Exception {
		long before = groupCount(overview(ATTENTION), "ordersToConfirm");
		long newer = order(customer("Zz Test Newer Order"), "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		long older = order(customer("Zz Test Older Order"), "PLACED", "450.00", item("Pimple Care Cream", "3000.50", 2));
		anOrder("CONFIRMED");
		anOrder("CANCELLED");
		createdAt("orders", older, "1990-01-01T00:00:00Z");
		createdAt("orders", newer, "1990-01-02T00:00:00Z");

		JsonNode group = overview(ATTENTION).get("ordersToConfirm");

		assertThat(group.get("count").asLong() - before).isEqualTo(2);
		assertThat(referencesIn(group.get("items"), "orderNo").subList(0, 2)).containsExactly(orderNoOf(older), orderNoOf(newer));
		JsonNode first = group.get("items").get(0);
		assertThat(keysOf(first)).containsExactlyInAnyOrder("id", "orderNo", "customerName", "total", "fulfilment", "placedAt");
		assertThat(first.get("total").asString()).isEqualTo("6451.00");
		assertThat(first.get("fulfilment").asString()).isEqualTo("DELIVERY");
		assertThat(first.get("placedAt").asString()).startsWith("1990-01-01");
	}

	// --- appointments that have passed -------------------------------------------------------------------------------------------

	@Test
	void listsTheConfirmedAppointmentsWhoseTimeHasPassedAndNeitherTheFutureNorTheCompleted() throws Exception {
		long before = groupCount(overview(ATTENTION), "appointmentsToComplete");
		long passed = appointmentAt(customer("Zz Test Passed"), "CONFIRMED", ancient(5), 30);
		appointmentAt(customer(), "CONFIRMED", colomboAt(40, 6, 0), 30);
		appointmentAt(customer(), "COMPLETED", ancient(6), 30);
		appointmentAt(customer(), "CANCELLED", ancient(7), 30);

		JsonNode group = overview(ATTENTION).get("appointmentsToComplete");

		assertThat(group.get("count").asLong() - before).isEqualTo(1);
		assertThat(referencesIn(group.get("items"), "refNo")).contains(refOf(passed));
		JsonNode item = group.get("items").get(0);
		assertThat(keysOf(item)).containsExactlyInAnyOrder("id", "refNo", "customerName", "type", "serviceName", "confirmedStart", "confirmedEnd");
	}

	@Test
	void anAppointmentLeavesOnceItIsMarkedCompleted() throws Exception {
		long passed = appointmentAt(customer(), "CONFIRMED", ancient(8), 30);
		long waiting = groupCount(overview(ATTENTION), "appointmentsToComplete");

		jdbc.update("UPDATE appointments SET status = 'COMPLETED' WHERE id = ?", passed);

		assertThat(groupCount(overview(ATTENTION), "appointmentsToComplete")).isEqualTo(waiting - 1);
	}

	// --- orders in progress ------------------------------------------------------------------------------------------------------

	@Test
	void listsTheReadyAndDispatchedOrdersWithTheirStatusAndCountsNoOthers() throws Exception {
		long before = groupCount(overview(ATTENTION), "ordersInProgress");
		long ready = anOrder("READY");
		long dispatched = anOrder("DISPATCHED");
		for (String status : List.of("PLACED", "CONFIRMED", "COMPLETED", "CANCELLED")) {
			anOrder(status);
		}
		jdbc.update("UPDATE orders SET ready_at = '1990-01-01T00:00:00Z' WHERE id = ?", ready);
		jdbc.update("UPDATE orders SET dispatched_at = '1990-01-02T00:00:00Z' WHERE id = ?", dispatched);

		JsonNode group = overview(ATTENTION).get("ordersInProgress");

		assertThat(group.get("count").asLong() - before).isEqualTo(2);
		assertThat(referencesIn(group.get("items"), "orderNo").subList(0, 2)).containsExactly(orderNoOf(ready), orderNoOf(dispatched));
		assertThat(referencesIn(group.get("items"), "status").subList(0, 2)).containsExactly("READY", "DISPATCHED");
		assertThat(group.get("items").get(0).get("since").asString()).startsWith("1990-01-01");
		assertThat(keysOf(group.get("items").get(0))).containsExactlyInAnyOrder("id", "orderNo", "customerName", "status", "fulfilment", "total", "since");
	}

	// --- unpaid invoices (rule R4) -----------------------------------------------------------------------------------------------

	@Test
	void listsTheLiveInvoicesThatStillOweTheOldestFirstWithWhatIsStillOwed() throws Exception {
		long newer = invoiceFor(order(customer("Zz Test Newer Debtor"), "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));
		long older = invoiceFor(order(customer("Zz Test Older Debtor"), "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 2)));
		pay(older, "CASH", "500.00");
		issuedOn(older, "1990-01-01");
		issuedOn(newer, "1990-01-02");
		long paid = invoiceFor(anOrder("CONFIRMED"));
		pay(paid, "CASH", "2000.00");
		long voided = invoiceFor(anOrder("CONFIRMED"));
		voidInvoice(voided, "Wrong order");
		issuedOn(paid, "1990-01-03");
		issuedOn(voided, "1990-01-04");

		JsonNode group = overview(ATTENTION).get("unpaidInvoices");

		JsonNode first = group.get("items").get(0);
		JsonNode second = group.get("items").get(1);
		assertThat(first.get("customerName").asString()).isEqualTo("Zz Test Older Debtor");
		assertThat(first.get("status").asString()).isEqualTo("PARTIALLY_PAID");
		assertThat(first.get("total").asString()).isEqualTo("4000.00");
		assertThat(first.get("balance").asString()).isEqualTo("3500.00");
		assertThat(first.get("issueDate").asString()).isEqualTo("1990-01-01");
		assertThat(second.get("customerName").asString()).isEqualTo("Zz Test Newer Debtor");
		assertThat(second.get("balance").asString()).isEqualTo("2000.00");
		assertThat(referencesIn(group.get("items"), "invoiceNo")).doesNotContain(invoiceNoOf(paid), invoiceNoOf(voided));
		assertThat(keysOf(first)).containsExactlyInAnyOrder("id", "invoiceNo", "customerName", "issueDate", "total", "balance", "status");
	}

	@Test
	void theCountAndTheAmountAreTheSummarysOwn() throws Exception {
		invoiceFor(anOrder("CONFIRMED"));

		JsonNode group = overview(ATTENTION).get("unpaidInvoices");
		JsonNode summary = summary();

		assertThat(group.get("count").asLong()).isEqualTo(unpaidCount(summary));
		assertThat(group.get("amountOutstanding").asString()).isEqualTo(outstanding(summary));
	}

	// --- completed but not invoiced ----------------------------------------------------------------------------------------------

	@Test
	void listsCompletedOrdersAndAppointmentsThatHaveNoLiveInvoiceAndDropsThemOnceInvoiced() throws Exception {
		long before = groupCount(overview(ATTENTION), "notInvoiced");
		long order = anOrder("COMPLETED");
		long appointment = treatment("COMPLETED", service("Zz Test Facial", "7500.00", "TREATMENT"));
		anOrder("CONFIRMED");
		treatment("CONFIRMED", service("Zz Test Other", "100.00", "TREATMENT"));
		jdbc.update("UPDATE orders SET completed_at = '1990-01-01T00:00:00Z' WHERE id = ?", order);
		jdbc.update("UPDATE appointments SET confirmed_start = '1989-12-31T23:00:00Z', confirmed_end = '1990-01-02T00:00:00Z' WHERE id = ?", appointment);

		JsonNode group = overview(ATTENTION).get("notInvoiced");

		assertThat(group.get("count").asLong() - before).isEqualTo(2);
		JsonNode first = group.get("items").get(0);
		JsonNode second = group.get("items").get(1);
		assertThat(first.get("kind").asString()).isEqualTo("ORDER");
		assertThat(first.get("reference").asString()).isEqualTo(orderNoOf(order));
		assertThat(second.get("kind").asString()).isEqualTo("APPOINTMENT");
		assertThat(second.get("reference").asString()).isEqualTo(refOf(appointment));
		assertThat(keysOf(first)).containsExactlyInAnyOrder("kind", "id", "reference", "customerName", "finishedAt");

		invoiceFor(order);
		invoiceForAppointment(appointment);
		assertThat(groupCount(overview(ATTENTION), "notInvoiced")).isEqualTo(before);
	}

	@Test
	void aVoidInvoiceDoesNotCountSoTheSaleIsNotInvoicedAgain() throws Exception {
		long order = anOrder("COMPLETED");
		jdbc.update("UPDATE orders SET completed_at = '1990-01-01T00:00:00Z' WHERE id = ?", order);
		long invoice = invoiceFor(order);
		long invoiced = groupCount(overview(ATTENTION), "notInvoiced");
		assertThat(referencesIn(overview(ATTENTION).get("notInvoiced").get("items"), "reference")).doesNotContain(orderNoOf(order));

		voidInvoice(invoice, "Wrong customer");

		JsonNode group = overview(ATTENTION).get("notInvoiced");
		assertThat(group.get("count").asLong()).isEqualTo(invoiced + 1);
		assertThat(referencesIn(group.get("items"), "reference")).as("listed again, not only counted").contains(orderNoOf(order));
	}

	// --- stock -------------------------------------------------------------------------------------------------------------------

	@Test
	void theLowMaterialsAreTheLowStockListAndTheSummarysCount() throws Exception {
		long low = material("Zz Test Attention Low", "5", "10", true);
		material("Zz Test Attention Plenty", "500", "10", true);
		material("Zz Test Attention Off", "1", "10", false);

		JsonNode group = overview(ATTENTION).get("lowMaterials");

		assertThat(group.get("count").asLong()).isEqualTo(count(summary(), "lowStockMaterials"));
		assertThat(group.get("count").asLong()).isEqualTo(body(ownerGet("/api/v1/admin/materials/low-stock")).size());
		assertThat(group.get("items").size()).isLessThanOrEqualTo(5);
		assertThat(low).isPositive();
	}

	@Test
	void theLowMaterialsComeByNameWithTheirStockAndMinimum() throws Exception {
		material("Zz Test Attention B", "5", "10", true);
		material("Zz Test Attention A", "0", "0", true);

		JsonNode items = overview(ATTENTION).get("lowMaterials").get("items");

		List<String> names = referencesIn(items, "name");
		assertThat(names).containsSubsequence("Zz Test Attention A", "Zz Test Attention B");
		JsonNode b = items.get(names.indexOf("Zz Test Attention B"));
		assertThat(keysOf(b)).containsExactlyInAnyOrder("id", "name", "unit", "currentStock", "lowStockThreshold");
		assertThat(new BigDecimal(b.get("currentStock").asString())).isEqualByComparingTo("5");
		assertThat(new BigDecimal(b.get("lowStockThreshold").asString())).isEqualByComparingTo("10");
	}

	@Test
	void anOutOfStockProductCountsOnlyWhileItIsStillOnTheShop() throws Exception {
		long product = jdbc.queryForObject("SELECT min(id) FROM products", Long.class);
		touchedProduct = product;
		wasInStock = jdbc.queryForObject("SELECT in_stock FROM products WHERE id = ?", Boolean.class, product);
		wasActive = jdbc.queryForObject("SELECT active FROM products WHERE id = ?", Boolean.class, product);
		jdbc.update("UPDATE products SET in_stock = TRUE, active = TRUE WHERE id = ?", product);
		long before = groupCount(overview(ATTENTION), "outOfStockProducts");

		jdbc.update("UPDATE products SET in_stock = FALSE WHERE id = ?", product);
		assertThat(groupCount(overview(ATTENTION), "outOfStockProducts")).isEqualTo(before + 1);
		JsonNode items = overview(ATTENTION).get("outOfStockProducts").get("items");
		assertThat(keysOf(items.get(0))).containsExactlyInAnyOrder("id", "name");

		jdbc.update("UPDATE products SET active = FALSE WHERE id = ?", product);
		assertThat(groupCount(overview(ATTENTION), "outOfStockProducts")).as("hidden from the shop, so nothing a customer can see").isEqualTo(before);
	}

	// A time in January 1990, older than anything another test makes, so what a test puts there is first in a list of the longest waiting.
	private static java.time.OffsetDateTime ancient(int day) {
		return java.time.OffsetDateTime.of(1990, 1, day, 6, 0, 0, 0, java.time.ZoneOffset.UTC);
	}

	private String invoiceNoOf(long invoiceId) {
		return jdbc.queryForObject("SELECT invoice_no FROM invoices WHERE id = ?", String.class, invoiceId);
	}

}
