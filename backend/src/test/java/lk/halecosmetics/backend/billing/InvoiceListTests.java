package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// GET /admin/invoices (A15): the invoice history, newest first, with a status filter, a search, an issue-date range and pages.
// Every test finds its own invoices by a customer name of its own, so what other tests left (nothing, but the database is
// shared) can never get in the way.
class InvoiceListTests extends AdminBillingTestBase {

	private long invoiceOf(String customerName, String total) throws Exception {
		return invoiceFor(order(customer(customerName), "CONFIRMED", "0.00", item("Alpha Arbutin Serum", total, 1)));
	}

	private void issuedOn(long invoiceId, String date) {
		jdbc.update("UPDATE invoices SET issue_date = ?::date WHERE id = ?", date, invoiceId);
	}

	// Spaces are written as they are read in the tests and encoded here, as a browser would.
	private JsonNode list(String query) throws Exception {
		Reply reply = ownerGet(INVOICES + "?" + query.replace(" ", "%20"));
		assertThat(reply.status()).as(query).isEqualTo(200);
		return body(reply);
	}

	private List<String> numbersIn(JsonNode page) {
		List<String> found = new ArrayList<>();
		page.get("items").forEach(item -> found.add(item.get("invoiceNo").asString()));
		return found;
	}

	private String numberOf(long invoiceId) {
		return jdbc.queryForObject("SELECT invoice_no FROM invoices WHERE id = ?", String.class, invoiceId);
	}

	@Test
	void eachRowHasWhatTheTableShows() throws Exception {
		long customer = customer("Zz Test Listing Nethmi");
		long order = order(customer, "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 2));
		long invoice = invoiceFor(order);

		JsonNode row = list("q=Zz Test Listing Nethmi").get("items").get(0);

		assertThat(row.propertyNames()).containsExactlyInAnyOrder("id", "invoiceNo", "status", "issueDate", "customerId", "customerName",
				"customerPhone", "source", "total", "paid", "balance");
		assertThat(row.get("id").asLong()).isEqualTo(invoice);
		assertThat(row.get("invoiceNo").asString()).isEqualTo(numberOf(invoice));
		assertThat(row.get("status").asString()).isEqualTo("UNPAID");
		assertThat(row.get("customerId").asLong()).isEqualTo(customer);
		assertThat(row.get("customerName").asString()).isEqualTo("Zz Test Listing Nethmi");
		assertThat(row.get("customerPhone").asString()).isEqualTo("94771234567");
		assertThat(row.get("source").get("type").asString()).isEqualTo("ORDER");
		assertThat(row.get("source").get("id").asLong()).isEqualTo(order);
		assertThat(row.get("source").get("refNo").asString()).startsWith("ORD-");
		assertThat(row.get("total").asString()).isEqualTo("4000.00");
		assertThat(row.get("paid").asString()).isEqualTo("0.00");
		assertThat(row.get("balance").asString()).isEqualTo("4000.00");
	}

	@Test
	void anAppointmentInvoiceShowsItsBookingReference() throws Exception {
		long peel = service("Zz Test Listing Peel", "4000.00", "TREATMENT");
		invoiceForAppointment(appointment(customer("Zz Test Listing Booking"), "COMPLETED", "TREATMENT", peel));

		JsonNode row = list("q=Zz Test Listing Booking").get("items").get(0);

		assertThat(row.get("source").get("type").asString()).isEqualTo("APPOINTMENT");
		assertThat(row.get("source").get("refNo").asString()).startsWith("BKG-");
	}

	@Test
	void listsTheNewestIssueDateFirstAndTheLaterEntryFirstOnTheSameDay() throws Exception {
		long oldest = invoiceOf("Zz Test Listing Order A", "1000.00");
		long middle = invoiceOf("Zz Test Listing Order B", "1000.00");
		long newest = invoiceOf("Zz Test Listing Order C", "1000.00");
		issuedOn(oldest, "2026-10-01");
		issuedOn(middle, "2026-11-05");
		issuedOn(newest, "2026-11-05");

		JsonNode page = list("q=Zz Test Listing Order");

		assertThat(numbersIn(page)).containsExactly(numberOf(newest), numberOf(middle), numberOf(oldest));
	}

	@Test
	void givesPagesAndTellsHowManyThereAre() throws Exception {
		for (int index = 1; index <= 5; index++) {
			invoiceOf("Zz Test Listing Paged " + index, "1000.00");
		}

		JsonNode first = list("q=Zz Test Listing Paged&size=2&page=0");
		JsonNode last = list("q=Zz Test Listing Paged&size=2&page=2");

		assertThat(first.propertyNames()).containsExactlyInAnyOrder("items", "page", "size", "totalItems", "totalPages");
		assertThat(first.get("items")).hasSize(2);
		assertThat(first.get("page").asInt()).isZero();
		assertThat(first.get("size").asInt()).isEqualTo(2);
		assertThat(first.get("totalItems").asInt()).isEqualTo(5);
		assertThat(first.get("totalPages").asInt()).isEqualTo(3);
		assertThat(last.get("items")).hasSize(1);
	}

	@Test
	void aPageHoldsTwentyUnlessAskedAndTheSizeAndPageAreHeldToTheLimits() throws Exception {
		for (int index = 1; index <= 21; index++) {
			invoiceOf("Zz Test Listing Many " + index, "1000.00");
		}

		JsonNode first = list("q=Zz Test Listing Many");

		assertThat(first.get("size").asInt()).isEqualTo(20);
		assertThat(first.get("items")).hasSize(20);
		assertThat(first.get("totalPages").asInt()).isEqualTo(2);
		for (String bad : new String[] { "size=0", "size=101", "page=-1", "size=abc", "page=abc" }) {
			assertThat(ownerGet(INVOICES + "?" + bad).status()).as(bad).isEqualTo(400);
		}
		assertThat(ownerGet(INVOICES + "?size=100").status()).isEqualTo(200);
		assertThat(ownerGet(INVOICES + "?size=1").status()).isEqualTo(200);
	}

	// --- the status filter -----------------------------------------------------------------------------------------------

	@Test
	void filtersByTheFourStatusesAndRefusesAnyOtherWord() throws Exception {
		long unpaid = invoiceOf("Zz Test Listing Status A", "1000.00");
		long partly = invoiceOf("Zz Test Listing Status B", "1000.00");
		long paid = invoiceOf("Zz Test Listing Status C", "1000.00");
		long voided = invoiceOf("Zz Test Listing Status D", "1000.00");
		jdbc.update("UPDATE invoices SET status = 'PARTIALLY_PAID' WHERE id = ?", partly);
		jdbc.update("UPDATE invoices SET status = 'PAID' WHERE id = ?", paid);
		markVoid(voided, "Wrong customer");

		assertThat(numbersIn(list("q=Zz Test Listing Status&status=UNPAID"))).containsExactly(numberOf(unpaid));
		assertThat(numbersIn(list("q=Zz Test Listing Status&status=PARTIALLY_PAID"))).containsExactly(numberOf(partly));
		assertThat(numbersIn(list("q=Zz Test Listing Status&status=PAID"))).containsExactly(numberOf(paid));
		assertThat(numbersIn(list("q=Zz Test Listing Status&status=VOID"))).containsExactly(numberOf(voided));
		assertThat(list("q=Zz Test Listing Status").get("items")).hasSize(4);
		for (String bad : new String[] { "status=SETTLED", "status=paid" }) {
			Reply reply = ownerGet(INVOICES + "?" + bad);
			assertThat(reply.status()).as(bad).isEqualTo(400);
			assertThat(fieldsIn(body(reply))).as(bad).contains("status");
		}
		assertThat(ownerGet(INVOICES + "?status=").status()).as("a blank status is no filter").isEqualTo(200);
	}

	// --- the search ------------------------------------------------------------------------------------------------------

	@Test
	void searchesByInvoiceNumberWhateverTheCaseAndPartOfIt() throws Exception {
		long invoice = invoiceOf("Zz Test Listing Search Number", "1000.00");
		String number = numberOf(invoice);

		assertThat(numbersIn(list("q=" + number))).contains(number);
		assertThat(numbersIn(list("q=" + number.toLowerCase()))).contains(number);
		assertThat(numbersIn(list("q=" + number.substring(3)))).contains(number);
		assertThat(numbersIn(list("q=HC-9999999"))).isEmpty();
	}

	@Test
	void searchesByCustomerNameInAnyCaseAndByPartOfIt() throws Exception {
		long invoice = invoiceOf("Zz Test Listing Search Dinuka Jayawardena", "1000.00");

		assertThat(numbersIn(list("q=dinuka jayawardena"))).containsExactly(numberOf(invoice));
		assertThat(numbersIn(list("q=JAYAWARDENA"))).containsExactly(numberOf(invoice));
		assertThat(numbersIn(list("q=nuka%20jaya"))).containsExactly(numberOf(invoice));
		assertThat(numbersIn(list("q=Zz Test Listing Search Nobody"))).isEmpty();
	}

	@Test
	void searchesByTheOrderOrBookingReference() throws Exception {
		long customer = customer("Zz Test Listing Search Ref");
		long order = order(customer, "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "1000.00", 1));
		long forOrder = invoiceFor(order);
		long peel = service("Zz Test Listing Search Peel", "1500.00", "TREATMENT");
		long appointment = appointment(customer("Zz Test Listing Search Ref Two"), "COMPLETED", "TREATMENT", peel);
		long forAppointment = invoiceForAppointment(appointment);
		String orderNo = jdbc.queryForObject("SELECT order_no FROM orders WHERE id = ?", String.class, order);
		String bookingRef = jdbc.queryForObject("SELECT ref_no FROM appointments WHERE id = ?", String.class, appointment);

		assertThat(numbersIn(list("q=" + orderNo))).containsExactly(numberOf(forOrder));
		assertThat(numbersIn(list("q=" + orderNo.toLowerCase()))).containsExactly(numberOf(forOrder));
		assertThat(numbersIn(list("q=" + bookingRef))).containsExactly(numberOf(forAppointment));
	}

	@Test
	void searchesByThePhoneHoweverItIsTyped() throws Exception {
		long invoice = invoiceFor(order(jdbc.queryForObject(
				"INSERT INTO customers (full_name, phone, email) VALUES ('Zz Test Listing Search Phone', '94719876543', ?) RETURNING id", Long.class,
				uniqueEmail()), "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "1000.00", 1)));

		assertThat(numbersIn(list("q=0719876543"))).containsExactly(numberOf(invoice));
		assertThat(numbersIn(list("q=071 987 6543"))).containsExactly(numberOf(invoice));
		assertThat(numbersIn(list("q=%2B94719876543"))).containsExactly(numberOf(invoice));
		assertThat(numbersIn(list("q=719876543"))).containsExactly(numberOf(invoice));
	}

	@Test
	void aPercentOrAnUnderscoreInTheSearchMatchesItselfAndNothingElse() throws Exception {
		long percent = invoiceOf("Zz Test Listing 100% Pure", "1000.00");
		invoiceOf("Zz Test Listing 1000 Pure", "1000.00");
		long underscore = invoiceOf("Zz Test Listing a_b", "1000.00");
		invoiceOf("Zz Test Listing axb", "1000.00");

		assertThat(numbersIn(list("q=100%25 Pure"))).containsExactly(numberOf(percent));
		assertThat(numbersIn(list("q=Listing a_b"))).containsExactly(numberOf(underscore));
		assertThat(numbersIn(list("q=%25"))).contains(numberOf(percent)).hasSize(1);
	}

	@Test
	void aBlankSearchIsNoSearch() throws Exception {
		invoiceOf("Zz Test Listing Blank", "1000.00");

		assertThat(list("q=").get("totalItems").asInt()).isEqualTo(invoiceCount());
		assertThat(list("q=%20%20").get("totalItems").asInt()).isEqualTo(invoiceCount());
	}

	@Test
	void theSearchAndTheStatusFilterWorkTogether() throws Exception {
		long unpaid = invoiceOf("Zz Test Listing Both A", "1000.00");
		long paid = invoiceOf("Zz Test Listing Both B", "1000.00");
		jdbc.update("UPDATE invoices SET status = 'PAID' WHERE id = ?", paid);

		assertThat(numbersIn(list("q=Zz Test Listing Both&status=UNPAID"))).containsExactly(numberOf(unpaid));
		assertThat(numbersIn(list("q=Zz Test Listing Both A&status=PAID"))).isEmpty();
	}

	// --- the issue-date range --------------------------------------------------------------------------------------------

	@Test
	void theDateRangeIncludesBothEndDays() throws Exception {
		long before = invoiceOf("Zz Test Listing Range A", "1000.00");
		long first = invoiceOf("Zz Test Listing Range B", "1000.00");
		long middle = invoiceOf("Zz Test Listing Range C", "1000.00");
		long last = invoiceOf("Zz Test Listing Range D", "1000.00");
		long after = invoiceOf("Zz Test Listing Range E", "1000.00");
		issuedOn(before, "2025-10-31");
		issuedOn(first, "2025-11-01");
		issuedOn(middle, "2025-11-15");
		issuedOn(last, "2025-11-30");
		issuedOn(after, "2025-12-01");

		assertThat(numbersIn(list("q=Zz Test Listing Range&from=2025-11-01&to=2025-11-30")))
				.containsExactly(numberOf(last), numberOf(middle), numberOf(first));
		assertThat(numbersIn(list("q=Zz Test Listing Range&from=2025-11-30"))).containsExactly(numberOf(after), numberOf(last));
		assertThat(numbersIn(list("q=Zz Test Listing Range&to=2025-10-31"))).containsExactly(numberOf(before));
	}

	@Test
	void aBadDateOrARangeThatRunsBackwardsIs400AndASingleDayIsFine() throws Exception {
		for (String bad : new String[] { "from=yesterday", "to=2025-13-40", "from=2025-11-30&to=2025-11-01", "from=11/30/2025" }) {
			assertThat(ownerGet(INVOICES + "?" + bad).status()).as(bad).isEqualTo(400);
		}
		assertThat(fieldsIn(body(ownerGet(INVOICES + "?from=yesterday")))).containsExactly("from");
		assertThat(fieldsIn(body(ownerGet(INVOICES + "?to=2025-13-40")))).containsExactly("to");
		assertThat(fieldsIn(body(ownerGet(INVOICES + "?from=2025-11-30&to=2025-11-01")))).containsExactly("to");
		assertThat(ownerGet(INVOICES + "?from=2025-11-30&to=2025-11-30").status()).isEqualTo(200);
	}

	// --- what has been paid ----------------------------------------------------------------------------------------------

	@Test
	void paidAndBalanceComeFromTheRecordedPayments() throws Exception {
		long invoice = invoiceOf("Zz Test Listing Paid Some", "2000.00");
		long none = invoiceOf("Zz Test Listing Paid None", "2000.00");
		payment(invoice, "CASH", "500.00", "2026-11-20", null);
		payment(invoice, "BANK_TRANSFER", "300.25", "2026-11-21", "TXN-1");

		JsonNode some = list("q=Zz Test Listing Paid Some").get("items").get(0);
		JsonNode nothing = list("q=Zz Test Listing Paid None").get("items").get(0);

		assertThat(some.get("paid").asString()).isEqualTo("800.25");
		assertThat(some.get("balance").asString()).isEqualTo("1199.75");
		assertThat(nothing.get("paid").asString()).isEqualTo("0.00");
		assertThat(nothing.get("balance").asString()).isEqualTo("2000.00");
		assertThat(none).isNotNull();
	}

	@Test
	void aVoidInvoiceKeepsItsPaymentsAndOwesNothing() throws Exception {
		long invoice = invoiceOf("Zz Test Listing Void Paid", "2000.00");
		payment(invoice, "CASH", "500.00", "2026-11-20", null);
		markVoid(invoice, "Issued against the wrong order");

		JsonNode row = list("q=Zz Test Listing Void Paid").get("items").get(0);

		assertThat(row.get("status").asString()).isEqualTo("VOID");
		assertThat(row.get("paid").asString()).isEqualTo("500.00");
		assertThat(row.get("balance").asString()).isEqualTo("0.00");
		assertThat(row.get("total").asString()).isEqualTo("2000.00");
	}
}
