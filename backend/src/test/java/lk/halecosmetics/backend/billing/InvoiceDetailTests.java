package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// GET /admin/invoices/{id}: the invoice as a document (lines and totals) and as a bill (what has been paid and what is owed),
// kept apart as the design keeps them: the document and its payment status are separate.
class InvoiceDetailTests extends AdminBillingTestBase {

	private JsonNode detail(long id) throws Exception {
		Reply reply = ownerGet(INVOICES + "/" + id);
		assertThat(reply.status()).isEqualTo(200);
		return body(reply);
	}

	@Test
	void isTheSameAnswerThatCreatingGave() throws Exception {
		long order = order("CONFIRMED", "450.00", item("Alpha Arbutin Serum", "2000.00", 2), item("Pimple Care Cream", "3000.00", 1));
		JsonNode created = body(createFor(order));

		JsonNode read = detail(created.get("id").asLong());

		assertThat(read).isEqualTo(created);
	}

	@Test
	void listsTheLinesInTheOrderTheyWereCopied() throws Exception {
		long order = order("CONFIRMED", "450.00", item("Third alphabetically", "1.00", 1), item("A first", "2.00", 1), item("Middle", "3.00", 1));
		long id = invoiceFor(order);

		JsonNode lines = detail(id).get("lines");

		List<String> names = new ArrayList<>();
		lines.forEach(line -> names.add(line.get("description").asString()));
		assertThat(names).containsExactly("Third alphabetically", "A first", "Middle", "Delivery");
	}

	@Test
	void showsEachPaymentWithItsMethodAmountDateAndReferenceOldestFirst() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "5750.00", 1)));
		payment(invoice, "BANK_TRANSFER", "5000.00", "2026-11-21", "TXN-889123");
		payment(invoice, "CASH", "250.00", "2026-11-20", null);

		JsonNode payments = detail(invoice).get("payments");

		assertThat(payments).hasSize(2);
		assertThat(payments.get(0).propertyNames()).containsExactlyInAnyOrder("method", "amount", "paidOn");
		assertThat(payments.get(0).get("method").asString()).isEqualTo("CASH");
		assertThat(payments.get(0).get("amount").asString()).isEqualTo("250.00");
		assertThat(payments.get(0).get("paidOn").asString()).isEqualTo("2026-11-20");
		assertThat(payments.get(1).propertyNames()).containsExactlyInAnyOrder("method", "amount", "paidOn", "reference");
		assertThat(payments.get(1).get("method").asString()).isEqualTo("BANK_TRANSFER");
		assertThat(payments.get(1).get("amount").asString()).isEqualTo("5000.00");
		assertThat(payments.get(1).get("reference").asString()).isEqualTo("TXN-889123");
	}

	@Test
	void paymentsOnTheSameDayComeInTheOrderTheyWereRecorded() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "5750.00", 1)));
		payment(invoice, "CASH", "100.00", "2026-11-20", "first");
		payment(invoice, "CASH", "200.00", "2026-11-20", "second");

		JsonNode payments = detail(invoice).get("payments");

		assertThat(payments.get(0).get("reference").asString()).isEqualTo("first");
		assertThat(payments.get(1).get("reference").asString()).isEqualTo("second");
	}

	@Test
	void paidAndBalanceAreWhatHasBeenRecordedAndWhatIsLeft() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "5750.00", 1)));
		payment(invoice, "BANK_TRANSFER", "5000.00", "2026-11-21", "TXN-889123");

		JsonNode partly = detail(invoice);

		assertThat(partly.get("paid").asString()).isEqualTo("5000.00");
		assertThat(partly.get("balance").asString()).isEqualTo("750.00");
		assertThat(partly.get("total").asString()).isEqualTo("5750.00");
		payment(invoice, "CASH", "750.00", "2026-11-22", null);
		JsonNode all = detail(invoice);
		assertThat(all.get("paid").asString()).isEqualTo("5750.00");
		assertThat(all.get("balance").asString()).isEqualTo("0.00");
	}

	@Test
	void theStatusIsWhatIsStoredNotWorkedOutOnTheFly() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		payment(invoice, "CASH", "500.00", "2026-11-20", null);

		assertThat(detail(invoice).get("status").asString()).isEqualTo("UNPAID");
		jdbc.update("UPDATE invoices SET status = 'PARTIALLY_PAID' WHERE id = ?", invoice);
		assertThat(detail(invoice).get("status").asString()).isEqualTo("PARTIALLY_PAID");
	}

	@Test
	void aVoidInvoiceShowsItsReasonKeepsItsPaymentsAndOwesNothing() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));
		payment(invoice, "CASH", "500.00", "2026-11-20", null);
		markVoid(invoice, "Issued against the wrong order");

		JsonNode read = detail(invoice);

		assertThat(read.get("status").asString()).isEqualTo("VOID");
		assertThat(read.get("voidedReason").asString()).isEqualTo("Issued against the wrong order");
		assertThat(read.get("payments")).hasSize(1);
		assertThat(read.get("paid").asString()).isEqualTo("500.00");
		assertThat(read.get("balance").asString()).isEqualTo("0.00");
		assertThat(read.get("total").asString()).isEqualTo("2000.00");
	}

	@Test
	void aLiveInvoiceHasNoVoidedReasonField() throws Exception {
		assertThat(detail(invoiceFor(anOrder("CONFIRMED"))).has("voidedReason")).isFalse();
	}

	@Test
	void aCustomerWithNoEmailHasNoEmailField() throws Exception {
		long customer = jdbc.queryForObject("INSERT INTO customers (full_name, phone) VALUES ('Zz Test No Email', '94771234567') RETURNING id", Long.class);
		long invoice = invoiceFor(order(customer, "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));

		JsonNode read = detail(invoice);

		assertThat(read.get("customer").has("email")).isFalse();
		assertThat(read.get("customer").get("fullName").asString()).isEqualTo("Zz Test No Email");
	}

	@Test
	void anInvoiceThatDoesNotExistIs404AndAnIdThatIsNotANumberIs400() throws Exception {
		assertThat(ownerGet(INVOICES + "/999999999").status()).isEqualTo(404);
		assertThat(ownerGet(INVOICES + "/abc").status()).isEqualTo(400);
	}

	@Test
	void theCustomerShownIsTheLinkedCustomerAsTheyAreNow() throws Exception {
		long customer = customer("Zz Test Before");
		long invoice = invoiceFor(order(customer, "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));

		jdbc.update("UPDATE customers SET full_name = 'Zz Test After' WHERE id = ?", customer);
		JsonNode read = detail(invoice);

		assertThat(read.get("customer").get("id").asLong()).isEqualTo(customer);
		assertThat(read.get("customer").get("fullName").asString()).isEqualTo("Zz Test After");
	}
}
