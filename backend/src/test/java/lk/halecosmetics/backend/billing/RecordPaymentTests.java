package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// POST /admin/invoices/{id}/payments (A14): the owner records a payment, and in one transaction the payment is written and the
// invoice's status is worked out again from what has been paid (rule R4). A payment above the balance is refused, and a void
// invoice accepts none. Nothing the client sends decides a status or a paid amount.
class RecordPaymentTests extends AdminBillingTestBase {

	@Test
	void recordsAPaymentAndAnswersWithTheInvoiceAsItNowIs() throws Exception {
		long invoice = anInvoice();

		Reply reply = postJson(paymentsOf(invoice), Map.of("method", "BANK_TRANSFER", "amount", "500.00", "paidOn", "2026-11-10", "reference", "TXN-889123"));

		assertThat(reply.status()).isEqualTo(201);
		assertThat(reply.headers().firstValue("Location")).hasValue("http://localhost:" + port + INVOICES + "/" + invoice);
		JsonNode answer = body(reply);
		assertThat(answer.get("id").asLong()).isEqualTo(invoice);
		assertThat(answer.get("status").asString()).isEqualTo("PARTIALLY_PAID");
		assertThat(answer.get("total").asString()).isEqualTo("2000.00");
		assertThat(answer.get("paid").asString()).isEqualTo("500.00");
		assertThat(answer.get("balance").asString()).isEqualTo("1500.00");
		assertThat(answer.get("payments")).hasSize(1);
		JsonNode payment = answer.get("payments").get(0);
		assertThat(payment.get("method").asString()).isEqualTo("BANK_TRANSFER");
		assertThat(payment.get("amount").asString()).isEqualTo("500.00");
		assertThat(payment.get("paidOn").asString()).isEqualTo("2026-11-10");
		assertThat(payment.get("reference").asString()).isEqualTo("TXN-889123");
		assertThat(paymentCount(invoice)).isEqualTo(1);
		assertThat(statusOf(invoice)).isEqualTo("PARTIALLY_PAID");
	}

	@Test
	void theAnswerIsTheSameAsReadingTheInvoiceAfterwards() throws Exception {
		long invoice = anInvoice();

		JsonNode answer = body(pay(invoice, "CASH", "750.50"));

		assertThat(body(ownerGet(INVOICES + "/" + invoice))).isEqualTo(answer);
	}

	// --- rule R4: the status follows the payments ----------------------------------------------------------------------------

	@Test
	void theStatusGoesFromUnpaidToPartiallyPaidToPaidAsPaymentsAreRecorded() throws Exception {
		long invoice = anInvoice();
		assertThat(body(ownerGet(INVOICES + "/" + invoice)).get("status").asString()).isEqualTo("UNPAID");

		JsonNode first = body(pay(invoice, "CASH", "500.00"));
		JsonNode second = body(pay(invoice, "BANK_TRANSFER", "1000.00"));
		JsonNode third = body(pay(invoice, "CASH", "500.00"));

		assertThat(first.get("status").asString()).isEqualTo("PARTIALLY_PAID");
		assertThat(second.get("status").asString()).isEqualTo("PARTIALLY_PAID");
		assertThat(second.get("balance").asString()).isEqualTo("500.00");
		assertThat(third.get("status").asString()).isEqualTo("PAID");
		assertThat(third.get("paid").asString()).isEqualTo("2000.00");
		assertThat(third.get("balance").asString()).isEqualTo("0.00");
		assertThat(third.get("payments")).hasSize(3);
		assertEveryStatusMatchesItsPayments();
	}

	@Test
	void payingTheWholeTotalInOneGoIsPaid() throws Exception {
		JsonNode answer = body(pay(anInvoice(), "BANK_TRANSFER", "2000.00"));

		assertThat(answer.get("status").asString()).isEqualTo("PAID");
		assertThat(answer.get("balance").asString()).isEqualTo("0.00");
	}

	@Test
	void theLastCentDecidesBetweenPartiallyPaidAndPaid() throws Exception {
		long invoice = anInvoice();

		JsonNode nearly = body(pay(invoice, "CASH", "1999.99"));
		JsonNode done = body(pay(invoice, "CASH", "0.01"));

		assertThat(nearly.get("status").asString()).isEqualTo("PARTIALLY_PAID");
		assertThat(nearly.get("balance").asString()).isEqualTo("0.01");
		assertThat(done.get("status").asString()).isEqualTo("PAID");
		assertThat(done.get("balance").asString()).isEqualTo("0.00");
	}

	@Test
	void aPaymentChangesNothingOnTheDocumentItself() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "450.00", item("Alpha Arbutin Serum", "2000.00", 2)));
		JsonNode before = body(ownerGet(INVOICES + "/" + invoice));

		JsonNode after = body(pay(invoice, "CASH", "1000.00"));

		for (String field : List.of("invoiceNo", "issueDate", "customer", "source", "lines", "subtotal", "discount", "total")) {
			assertThat(after.get(field)).as(field).isEqualTo(before.get(field));
		}
	}

	@Test
	void anythingTheClientSendsForAStatusOrAPaidAmountIsIgnored() throws Exception {
		long invoice = anInvoice();
		Map<String, Object> request = new LinkedHashMap<>();
		request.put("method", "CASH");
		request.put("amount", "100.00");
		request.put("status", "PAID");
		request.put("paid", "2000.00");
		request.put("balance", "0.00");
		request.put("total", "100.00");
		request.put("invoiceId", 1);

		JsonNode answer = body(postJson(paymentsOf(invoice), request));

		assertThat(answer.get("status").asString()).isEqualTo("PARTIALLY_PAID");
		assertThat(answer.get("paid").asString()).isEqualTo("100.00");
		assertThat(answer.get("balance").asString()).isEqualTo("1900.00");
		assertThat(answer.get("total").asString()).isEqualTo("2000.00");
		assertThat(answer.get("id").asLong()).isEqualTo(invoice);
	}

	// --- more than is owed -------------------------------------------------------------------------------------------------

	@Test
	void aPaymentAboveTheBalanceIs409AndChangesNothing() throws Exception {
		long invoice = anInvoice();
		pay(invoice, "CASH", "1250.00");

		for (String amount : List.of("750.01", "751.00", "9999999.00")) {
			Reply reply = pay(invoice, "CASH", amount);

			assertThat(reply.status()).as(amount).isEqualTo(409);
			assertThat(body(reply).get("code").asString()).as(amount).isEqualTo("OVERPAYMENT");
			assertThat(body(reply).get("message").asString()).as(amount).contains("750.00");
		}
		assertThat(paymentCount(invoice)).isEqualTo(1);
		assertThat(statusOf(invoice)).isEqualTo("PARTIALLY_PAID");
		assertThat(pay(invoice, "CASH", "750.00").status()).as("the exact balance is fine").isEqualTo(201);
		assertEveryStatusMatchesItsPayments();
	}

	@Test
	void anInvoicePaidInFullAcceptsNoMore() throws Exception {
		long invoice = anInvoice();
		pay(invoice, "CASH", "2000.00");

		Reply reply = pay(invoice, "CASH", "0.01");

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("OVERPAYMENT");
		assertThat(body(reply).get("message").asString()).isEqualTo("That invoice is already paid in full.");
		assertThat(paymentCount(invoice)).isEqualTo(1);
		assertThat(statusOf(invoice)).isEqualTo("PAID");
	}

	@Test
	void aVoidInvoiceAcceptsNoPayments() throws Exception {
		long invoice = anInvoice();
		markVoid(invoice, "Issued in error");

		Reply reply = pay(invoice, "CASH", "100.00");

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("INVALID_STATUS_TRANSITION");
		assertThat(body(reply).get("message").asString()).isEqualTo("A void invoice accepts no payments.");
		assertThat(paymentCount(invoice)).isZero();
		assertThat(statusOf(invoice)).isEqualTo("VOID");
	}

	// --- what the request must say -----------------------------------------------------------------------------------------

	@Test
	void anAmountThatIsMissingNothingNegativeOrTooPreciseIs400OnTheAmount() throws Exception {
		long invoice = anInvoice();

		for (Object bad : new Object[] { "0", "0.00", "-1.00", "10.005", "12345678901.00" }) {
			Reply reply = pay(invoice, Map.of("method", "CASH", "amount", bad));

			assertThat(reply.status()).as("amount " + bad).isEqualTo(400);
			assertThat(fieldsIn(body(reply))).as("amount " + bad).containsExactly("amount");
		}
		Reply missing = pay(invoice, Map.of("method", "CASH"));
		assertThat(missing.status()).isEqualTo(400);
		assertThat(fieldsIn(body(missing))).containsExactly("amount");
		assertThat(pay(invoice, Map.of("method", "CASH", "amount", "abc")).status()).as("not a number").isEqualTo(400);
		assertThat(paymentCount(invoice)).isZero();
	}

	@Test
	void aMethodThatIsMissingOrNotCashOrBankTransferIs400() throws Exception {
		long invoice = anInvoice();

		Reply missing = pay(invoice, Map.of("amount", "100.00"));

		assertThat(missing.status()).isEqualTo(400);
		assertThat(fieldsIn(body(missing))).containsExactly("method");
		for (String bad : List.of("CARD", "cash", "", "CHEQUE")) {
			assertThat(pay(invoice, bad, "100.00").status()).as("method " + bad).isEqualTo(400);
		}
		assertThat(pay(invoice, "CASH", "100.00").status()).isEqualTo(201);
		assertThat(pay(invoice, "BANK_TRANSFER", "100.00").status()).isEqualTo(201);
		assertThat(paymentCount(invoice)).isEqualTo(2);
	}

	@Test
	void everyProblemIsReportedTogether() throws Exception {
		Reply reply = pay(anInvoice(), Map.of("amount", "-5", "reference", "x".repeat(101)));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldsIn(body(reply))).containsExactlyInAnyOrder("method", "amount", "reference");
	}

	@Test
	void theDateIsTodayInColomboWhenLeftOutAndMayBeEarlierThanTheInvoiceButNotInTheFuture() throws Exception {
		long invoice = anInvoice();
		LocalDate before = todayInColombo();

		JsonNode today = body(pay(invoice, "CASH", "100.00")).get("payments").get(0);
		JsonNode early = body(pay(invoice, Map.of("method", "CASH", "amount", "100.00", "paidOn", "2020-01-31"))).get("payments").get(0);
		Reply tomorrow = pay(invoice, Map.of("method", "CASH", "amount", "100.00", "paidOn", todayInColombo().plusDays(1).toString()));
		Reply todayItself = pay(invoice, Map.of("method", "CASH", "amount", "100.00", "paidOn", todayInColombo().toString()));

		assertThat(LocalDate.parse(today.get("paidOn").asString())).isBetween(before, todayInColombo());
		assertThat(early.get("paidOn").asString()).isEqualTo("2020-01-31");
		assertThat(tomorrow.status()).isEqualTo(400);
		assertThat(fieldsIn(body(tomorrow))).containsExactly("paidOn");
		assertThat(todayItself.status()).isEqualTo(201);
		assertThat(pay(invoice, Map.of("method", "CASH", "amount", "100.00", "paidOn", "yesterday")).status()).isEqualTo(400);
		assertThat(paymentCount(invoice)).isEqualTo(3);
	}

	@Test
	void theReferenceIsTrimmedLeftOutWhenBlankAndHeldTo100Characters() throws Exception {
		long invoice = anInvoice();

		JsonNode trimmed = body(pay(invoice, Map.of("method", "BANK_TRANSFER", "amount", "100.00", "reference", "  TXN-1  "))).get("payments").get(0);
		JsonNode blank = body(pay(invoice, Map.of("method", "CASH", "amount", "100.00", "reference", "   "))).get("payments").get(1);
		Reply tooLong = pay(invoice, Map.of("method", "CASH", "amount", "100.00", "reference", "x".repeat(101)));
		Reply longest = pay(invoice, Map.of("method", "CASH", "amount", "100.00", "reference", "x".repeat(100)));

		assertThat(trimmed.get("reference").asString()).isEqualTo("TXN-1");
		assertThat(blank.has("reference")).isFalse();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM payments WHERE invoice_id = ? AND reference IS NULL", Integer.class, invoice)).isEqualTo(1);
		assertThat(tooLong.status()).isEqualTo(400);
		assertThat(fieldsIn(body(tooLong))).containsExactly("reference");
		assertThat(longest.status()).isEqualTo(201);
	}

	@Test
	void anInvoiceThatDoesNotExistIs404AndAnIdThatIsNotANumberIs400() throws Exception {
		assertThat(postJson(INVOICES + "/999999999/payments", Map.of("method", "CASH", "amount", "100.00")).status()).isEqualTo(404);
		assertThat(postJson(INVOICES + "/abc/payments", Map.of("method", "CASH", "amount", "100.00")).status()).isEqualTo(400);
	}

	@Test
	void aBodyThatIsNotJsonIs400() throws Exception {
		long invoice = anInvoice();

		assertThat(http.post(paymentsOf(invoice), "not json", owner.headers()).status()).isEqualTo(400);
		assertThat(http.post(paymentsOf(invoice), "", owner.headers()).status()).isEqualTo(400);
		assertThat(paymentCount(invoice)).isZero();
	}

	// --- two payments at the same moment -------------------------------------------------------------------------------------

	@Test
	void paymentsThatTogetherWouldPassTheTotalCannotAllGoThrough() throws Exception {
		for (int round = 0; round < 3; round++) {
			long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "1000.00", 1)));
			List<Callable<Reply>> calls = new ArrayList<>();
			for (int index = 0; index < 6; index++) {
				calls.add(() -> pay(invoice, "CASH", "400.00"));
			}

			List<Reply> replies = atTheSameTime(calls);

			List<Integer> statuses = replies.stream().map(Reply::status).toList();
			assertThat(statuses.stream().filter(status -> status == 201).count()).as("round %d: %s", round, statuses).isEqualTo(2);
			assertThat(statuses.stream().filter(status -> status == 409).count()).as("round %d: %s", round, statuses).isEqualTo(4);
			replies.stream().filter(reply -> reply.status() == 409).forEach(reply -> {
				try {
					assertThat(body(reply).get("code").asString()).isEqualTo("OVERPAYMENT");
				}
				catch (Exception exception) {
					throw new IllegalStateException(exception);
				}
			});
			assertThat(paymentCount(invoice)).isEqualTo(2);
			assertThat(statusOf(invoice)).isEqualTo("PARTIALLY_PAID");
			assertEveryStatusMatchesItsPayments();
		}
	}

	@Test
	void severalPaymentsOfTheWholeBalanceAtOnceLeaveExactlyOne() throws Exception {
		for (int round = 0; round < 3; round++) {
			long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "1000.00", 1)));
			List<Callable<Integer>> calls = new ArrayList<>();
			for (int index = 0; index < 6; index++) {
				calls.add(() -> pay(invoice, "BANK_TRANSFER", "1000.00").status());
			}

			List<Integer> statuses = atTheSameTime(calls);

			assertThat(statuses.stream().filter(status -> status == 201).count()).as("round %d: %s", round, statuses).isEqualTo(1);
			assertThat(statuses.stream().filter(status -> status == 409).count()).as("round %d: %s", round, statuses).isEqualTo(5);
			assertThat(statusOf(invoice)).isEqualTo("PAID");
			assertEveryStatusMatchesItsPayments();
		}
	}

	@Test
	void paymentsOnDifferentInvoicesAtOnceDoNotGetInEachOthersWay() throws Exception {
		List<Long> invoices = new ArrayList<>();
		List<Callable<Integer>> calls = new ArrayList<>();
		for (int index = 0; index < 6; index++) {
			long invoice = anInvoice();
			invoices.add(invoice);
			calls.add(() -> pay(invoice, "CASH", "2000.00").status());
		}

		List<Integer> statuses = atTheSameTime(calls);

		assertThat(statuses).containsOnly(201);
		invoices.forEach(invoice -> assertThat(statusOf(invoice)).isEqualTo("PAID"));
		assertEveryStatusMatchesItsPayments();
	}
}
