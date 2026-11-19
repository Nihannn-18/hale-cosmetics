package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// PATCH /admin/invoices/{id}/void (A14): a wrong invoice is voided, never deleted. It keeps its number, its lines and its payments
// (the document and its payments are separate things, as in the design), owes nothing any more, and frees its order or appointment
// for a replacement. Voiding cannot be undone.
class VoidInvoiceTests extends AdminBillingTestBase {

	@Test
	void voidsAnInvoiceWithItsReasonAndAnswersWithTheInvoiceAsItNowIs() throws Exception {
		long invoice = anInvoice();
		String number = body(ownerGet(INVOICES + "/" + invoice)).get("invoiceNo").asString();

		Reply reply = voidInvoice(invoice, "Issued against the wrong order");

		assertThat(reply.status()).isEqualTo(200);
		JsonNode answer = body(reply);
		assertThat(answer.get("id").asLong()).isEqualTo(invoice);
		assertThat(answer.get("invoiceNo").asString()).isEqualTo(number);
		assertThat(answer.get("status").asString()).isEqualTo("VOID");
		assertThat(answer.get("voidedReason").asString()).isEqualTo("Issued against the wrong order");
		assertThat(answer.get("balance").asString()).isEqualTo("0.00");
		assertThat(answer.get("total").asString()).isEqualTo("2000.00");
		assertThat(statusOf(invoice)).isEqualTo("VOID");
		assertThat(jdbc.queryForObject("SELECT voided_reason FROM invoices WHERE id = ?", String.class, invoice)).isEqualTo("Issued against the wrong order");
		assertThat(body(ownerGet(INVOICES + "/" + invoice))).isEqualTo(answer);
	}

	@Test
	void anInvoiceInAnyLiveStatusMayBeVoided() throws Exception {
		long unpaid = anInvoice();
		long partly = anInvoice();
		long paid = anInvoice();
		pay(partly, "CASH", "500.00");
		pay(paid, "CASH", "2000.00");

		for (long invoice : new long[] { unpaid, partly, paid }) {
			assertThat(voidInvoice(invoice, "Wrong customer").status()).as(statusOf(invoice)).isEqualTo(200);
			assertThat(statusOf(invoice)).isEqualTo("VOID");
		}
	}

	@Test
	void voidingKeepsTheLinesTheNumberAndEveryRecordedPayment() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "450.00", item("Alpha Arbutin Serum", "2000.00", 2)));
		pay(invoice, "BANK_TRANSFER", "1000.00");
		pay(invoice, "CASH", "500.00");
		JsonNode before = body(ownerGet(INVOICES + "/" + invoice));

		JsonNode after = body(voidInvoice(invoice, "Issued against the wrong order"));

		assertThat(after.get("payments")).isEqualTo(before.get("payments"));
		assertThat(after.get("paid").asString()).isEqualTo("1500.00");
		assertThat(after.get("balance").asString()).isEqualTo("0.00");
		for (String field : List.of("invoiceNo", "issueDate", "customer", "source", "lines", "subtotal", "discount", "total")) {
			assertThat(after.get(field)).as(field).isEqualTo(before.get(field));
		}
		assertThat(paymentCount(invoice)).isEqualTo(2);
		assertEveryStatusMatchesItsPayments();
	}

	@Test
	void anInvoiceThatIsAlreadyVoidIs409AndKeepsItsFirstReason() throws Exception {
		long invoice = anInvoice();
		voidInvoice(invoice, "First reason");

		Reply again = voidInvoice(invoice, "Second reason");

		assertThat(again.status()).isEqualTo(409);
		assertThat(body(again).get("code").asString()).isEqualTo("INVALID_STATUS_TRANSITION");
		assertThat(body(again).get("message").asString()).isEqualTo("That invoice is already void.");
		assertThat(jdbc.queryForObject("SELECT voided_reason FROM invoices WHERE id = ?", String.class, invoice)).isEqualTo("First reason");
	}

	@Test
	void voidingCannotBeUndoneAndNothingElseSetsAStatus() throws Exception {
		long invoice = anInvoice();
		voidInvoice(invoice, "Wrong customer");

		assertThat(http.patch(INVOICES + "/" + invoice, json.writeValueAsString(Map.of("status", "UNPAID")), owner.headers()).status()).isIn(404, 405);
		assertThat(http.patch(INVOICES + "/" + invoice + "/unvoid", "{}", owner.headers()).status()).isIn(404, 405);
		assertThat(http.patch(INVOICES + "/" + invoice + "/status", json.writeValueAsString(Map.of("status", "PAID")), owner.headers()).status()).isIn(404, 405);
		assertThat(pay(invoice, "CASH", "100.00").status()).as("a void invoice takes no payment").isEqualTo(409);
		assertThat(statusOf(invoice)).isEqualTo("VOID");
	}

	// --- a replacement ---------------------------------------------------------------------------------------------------------

	@Test
	void voidingFreesTheOrderForAReplacementWithANewNumber() throws Exception {
		long order = anOrder("CONFIRMED");
		JsonNode first = body(createFor(order));
		assertThat(createFor(order).status()).as("one live invoice at a time").isEqualTo(409);

		voidInvoice(first.get("id").asLong(), "Wrong discount");
		JsonNode replacement = body(createFor(order));

		assertThat(replacement.get("invoiceNo").asString()).isNotEqualTo(first.get("invoiceNo").asString());
		assertThat(Long.parseLong(replacement.get("invoiceNo").asString().substring(3))).isGreaterThan(Long.parseLong(first.get("invoiceNo").asString().substring(3)));
		assertThat(replacement.get("status").asString()).isEqualTo("UNPAID");
		assertThat(statusOf(first.get("id").asLong())).isEqualTo("VOID");
	}

	@Test
	void voidingFreesTheAppointmentForAReplacement() throws Exception {
		long appointment = treatment("COMPLETED", service("Zz Test Peel", "4000.00", "TREATMENT"));
		long first = invoiceForAppointment(appointment);

		voidInvoice(first, "Wrong discount");

		assertThat(createForAppointment(appointment).status()).isEqualTo(201);
	}

	@Test
	void aVoidInvoiceIsOnTheListAsVoidWithItsPaymentsAndNoBalance() throws Exception {
		long customer = customer("Zz Test Void Listing");
		long invoice = invoiceFor(order(customer, "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));
		pay(invoice, "CASH", "500.00");
		voidInvoice(invoice, "Wrong customer");

		JsonNode row = body(ownerGet(INVOICES + "?status=VOID&q=Zz%20Test%20Void%20Listing")).get("items").get(0);

		assertThat(row.get("status").asString()).isEqualTo("VOID");
		assertThat(row.get("paid").asString()).isEqualTo("500.00");
		assertThat(row.get("balance").asString()).isEqualTo("0.00");
	}

	// --- the reason --------------------------------------------------------------------------------------------------------------

	@Test
	void aReasonIsRequiredTrimmedAndHeldTo300Characters() throws Exception {
		long invoice = anInvoice();

		for (Object bad : new Object[] { "", "   ", "x".repeat(301) }) {
			Reply reply = http.patch(INVOICES + "/" + invoice + "/void", json.writeValueAsString(Map.of("reason", bad)), owner.headers());

			assertThat(reply.status()).as("reason " + bad.toString().length()).isEqualTo(400);
			assertThat(fieldsIn(body(reply))).containsExactly("reason");
		}
		Reply missing = http.patch(INVOICES + "/" + invoice + "/void", "{}", owner.headers());
		assertThat(missing.status()).isEqualTo(400);
		assertThat(fieldsIn(body(missing))).containsExactly("reason");
		assertThat(statusOf(invoice)).as("a refused void changes nothing").isEqualTo("UNPAID");

		assertThat(body(voidInvoice(invoice, "  Wrong customer  ")).get("voidedReason").asString()).isEqualTo("Wrong customer");
		long other = anInvoice();
		assertThat(voidInvoice(other, "x".repeat(300)).status()).isEqualTo(200);
	}

	@Test
	void aBodyThatIsNotJsonIs400() throws Exception {
		long invoice = anInvoice();

		assertThat(http.patch(INVOICES + "/" + invoice + "/void", "not json", owner.headers()).status()).isEqualTo(400);
		assertThat(statusOf(invoice)).isEqualTo("UNPAID");
	}

	@Test
	void anInvoiceThatDoesNotExistIs404AndAnIdThatIsNotANumberIs400() throws Exception {
		assertThat(voidInvoice(999_999_999L, "Wrong customer").status()).isEqualTo(404);
		assertThat(http.patch(INVOICES + "/abc/void", json.writeValueAsString(Map.of("reason", "x")), owner.headers()).status()).isEqualTo(400);
	}

	// --- at the same moment --------------------------------------------------------------------------------------------------------

	@Test
	void severalVoidsAtOnceLeaveOneSuccessAndTheRestTold409() throws Exception {
		for (int round = 0; round < 3; round++) {
			long invoice = anInvoice();
			List<Callable<Integer>> calls = new ArrayList<>();
			for (int index = 0; index < 6; index++) {
				int number = index;
				calls.add(() -> voidInvoice(invoice, "Reason " + number).status());
			}

			List<Integer> statuses = atTheSameTime(calls);

			assertThat(statuses.stream().filter(status -> status == 200).count()).as("round %d: %s", round, statuses).isEqualTo(1);
			assertThat(statuses.stream().filter(status -> status == 409).count()).as("round %d: %s", round, statuses).isEqualTo(5);
			assertThat(statusOf(invoice)).isEqualTo("VOID");
		}
	}

	@Test
	void aPaymentAndAVoidAtOnceNeverLeaveAPaymentOnAnInvoiceThatSaidNo() throws Exception {
		for (int round = 0; round < 4; round++) {
			long invoice = anInvoice();
			List<Callable<Integer>> calls = List.of(() -> pay(invoice, "CASH", "500.00").status(), () -> voidInvoice(invoice, "Wrong customer").status());

			List<Integer> statuses = atTheSameTime(calls);

			assertThat(statuses.get(1)).as("the void always goes through: %s", statuses).isEqualTo(200);
			assertThat(statusOf(invoice)).isEqualTo("VOID");
			// Either the payment went in first (201, and it stays on the record) or the void did (409, and nothing was recorded).
			assertThat(paymentCount(invoice)).as("round %d: %s", round, statuses).isEqualTo(statuses.get(0) == 201 ? 1 : 0);
			assertThat(statuses.get(0)).isIn(201, 409);
			assertEveryStatusMatchesItsPayments();
		}
	}
}
