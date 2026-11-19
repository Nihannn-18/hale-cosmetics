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

// POST /admin/invoices with an orderId (A13): the invoice copies the order's lines and prices (rule R7), takes the next number
// from the database sequence, and starts Unpaid (rule R4). Nothing the client sends decides a price or a total.
class CreateInvoiceFromOrderTests extends AdminBillingTestBase {

	@Test
	void createsTheInvoiceAndSaysWhereItIs() throws Exception {
		long customer = customer("Zz Test Nethmi Perera");
		long order = order(customer, "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 2), item("Pimple Care Cream", "3000.00", 1));
		LocalDate before = todayInColombo();

		Reply reply = createFor(order);

		assertThat(reply.status()).isEqualTo(201);
		JsonNode invoice = body(reply);
		long id = invoice.get("id").asLong();
		assertThat(reply.headers().firstValue("Location")).hasValue("http://localhost:" + port + INVOICES + "/" + id);
		assertThat(invoice.get("invoiceNo").asString()).matches("HC-\\d{4,}");
		assertThat(invoice.get("status").asString()).isEqualTo("UNPAID");
		assertThat(LocalDate.parse(invoice.get("issueDate").asString())).isBetween(before, todayInColombo());
		assertThat(invoice.get("customer").get("id").asLong()).isEqualTo(customer);
		assertThat(invoice.get("customer").get("fullName").asString()).isEqualTo("Zz Test Nethmi Perera");
		assertThat(invoice.get("customer").get("phone").asString()).isEqualTo("94771234567");
		assertThat(invoice.get("source").get("type").asString()).isEqualTo("ORDER");
		assertThat(invoice.get("source").get("id").asLong()).isEqualTo(order);
		assertThat(invoice.get("source").get("refNo").asString()).isEqualTo(jdbc.queryForObject("SELECT order_no FROM orders WHERE id = ?", String.class, order));
		assertThat(invoice.get("subtotal").asString()).isEqualTo("7000.00");
		assertThat(invoice.get("discount").asString()).isEqualTo("0.00");
		assertThat(invoice.get("total").asString()).isEqualTo("7000.00");
		assertThat(invoice.get("paid").asString()).isEqualTo("0.00");
		assertThat(invoice.get("balance").asString()).isEqualTo("7000.00");
		assertThat(invoice.get("payments")).isEmpty();
	}

	@Test
	void theAnswerHasExactlyTheDocumentedFields() throws Exception {
		JsonNode invoice = body(createFor(anOrder("PLACED")));

		assertThat(invoice.propertyNames()).containsExactlyInAnyOrder("id", "invoiceNo", "status", "issueDate", "customer", "source", "lines",
				"subtotal", "discount", "total", "paid", "balance", "payments");
		assertThat(invoice.get("customer").propertyNames()).containsExactlyInAnyOrder("id", "fullName", "phone", "email");
		assertThat(invoice.get("source").propertyNames()).containsExactlyInAnyOrder("type", "id", "refNo");
		assertThat(invoice.get("lines").get(0).propertyNames()).containsExactlyInAnyOrder("description", "quantity", "unitPrice", "lineTotal");
	}

	@Test
	void copiesEachItemWithItsNameQuantityAndPriceInTheOrdersOrder() throws Exception {
		long order = order("COMPLETED", "0.00", item("Alpha Arbutin Serum", "2000.00", 2), item("Pimple Care Cream", "3000.50", 1),
				item("Whitening Body Butter", "4500.00", 3));

		JsonNode lines = body(createFor(order)).get("lines");

		assertThat(lines).hasSize(3);
		assertThat(lines.get(0).get("description").asString()).isEqualTo("Alpha Arbutin Serum");
		assertThat(lines.get(0).get("quantity").asInt()).isEqualTo(2);
		assertThat(lines.get(0).get("unitPrice").asString()).isEqualTo("2000.00");
		assertThat(lines.get(0).get("lineTotal").asString()).isEqualTo("4000.00");
		assertThat(lines.get(1).get("description").asString()).isEqualTo("Pimple Care Cream");
		assertThat(lines.get(1).get("unitPrice").asString()).isEqualTo("3000.50");
		assertThat(lines.get(1).get("lineTotal").asString()).isEqualTo("3000.50");
		assertThat(lines.get(2).get("description").asString()).isEqualTo("Whitening Body Butter");
		assertThat(lines.get(2).get("lineTotal").asString()).isEqualTo("13500.00");
	}

	@Test
	void aDeliveryFeeIsALineOfItsOwnAndNoFeeMeansNoLine() throws Exception {
		JsonNode withFee = body(createFor(order("PLACED", "450.00", item("Alpha Arbutin Serum", "2000.00", 1))));
		JsonNode withoutFee = body(createFor(order("PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1))));

		JsonNode delivery = withFee.get("lines").get(1);
		assertThat(withFee.get("lines")).hasSize(2);
		assertThat(delivery.get("description").asString()).isEqualTo("Delivery");
		assertThat(delivery.get("quantity").asInt()).isEqualTo(1);
		assertThat(delivery.get("unitPrice").asString()).isEqualTo("450.00");
		assertThat(delivery.get("lineTotal").asString()).isEqualTo("450.00");
		assertThat(withFee.get("subtotal").asString()).isEqualTo("2450.00");
		assertThat(withFee.get("total").asString()).isEqualTo("2450.00");
		assertThat(withoutFee.get("lines")).hasSize(1);
		assertThat(withoutFee.get("total").asString()).isEqualTo("2000.00");
	}

	@Test
	void theInvoiceTotalIsTheOrderTotalAndTheLinesAddUpToTheSubtotalInTheDatabase() throws Exception {
		long order = order("READY", "450.00", item("A", "1999.99", 3), item("B", "0.01", 7));
		java.math.BigDecimal orderTotal = jdbc.queryForObject("SELECT total FROM orders WHERE id = ?", java.math.BigDecimal.class, order);

		JsonNode invoice = body(createFor(order));
		long id = invoice.get("id").asLong();

		assertThat(new java.math.BigDecimal(invoice.get("total").asString())).isEqualByComparingTo(orderTotal);
		assertThat(jdbc.queryForObject("SELECT sum(line_total) FROM invoice_lines WHERE invoice_id = ?", java.math.BigDecimal.class, id))
				.isEqualByComparingTo(jdbc.queryForObject("SELECT subtotal FROM invoices WHERE id = ?", java.math.BigDecimal.class, id));
		assertThat(jdbc.queryForObject("SELECT total FROM invoices WHERE id = ?", java.math.BigDecimal.class, id))
				.isEqualByComparingTo(jdbc.queryForObject("SELECT subtotal - discount FROM invoices WHERE id = ?", java.math.BigDecimal.class, id));
	}

	// --- rule R7: the server decides every figure ------------------------------------------------------------------------

	@Test
	void anythingTheClientSendsForANumberAStatusOrALineIsIgnored() throws Exception {
		long order = anOrder("CONFIRMED");
		Map<String, Object> request = new LinkedHashMap<>();
		request.put("orderId", order);
		request.put("invoiceNo", "HC-0001");
		request.put("status", "PAID");
		request.put("subtotal", "1.00");
		request.put("total", "1.00");
		request.put("paid", "2000.00");
		request.put("balance", "0.00");
		request.put("issueDate", "2020-01-01");
		request.put("lines", List.of(Map.of("description", "Free gift", "quantity", 1, "unitPrice", "0.01")));
		request.put("customerId", 1);

		Reply reply = postJson(INVOICES, request);

		assertThat(reply.status()).isEqualTo(201);
		JsonNode invoice = body(reply);
		assertThat(invoice.get("invoiceNo").asString()).isNotEqualTo("HC-0001").matches("HC-\\d{4,}");
		assertThat(invoice.get("status").asString()).isEqualTo("UNPAID");
		assertThat(invoice.get("total").asString()).isEqualTo("2000.00");
		assertThat(invoice.get("paid").asString()).isEqualTo("0.00");
		assertThat(invoice.get("issueDate").asString()).isNotEqualTo("2020-01-01");
		assertThat(invoice.get("lines")).hasSize(1);
		assertThat(invoice.get("lines").get(0).get("description").asString()).isEqualTo("Alpha Arbutin Serum");
		assertThat(invoice.get("customer").get("id").asLong()).isNotEqualTo(1L);
	}

	@Test
	void theInvoiceKeepsWhatTheOrderPaidWhateverTheCataloguePriceIsNow() throws Exception {
		long order = order("COMPLETED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		jdbc.update("UPDATE products SET price = price + 1000, name = name || ' (renamed)'");

		JsonNode invoice = body(createFor(order));

		assertThat(invoice.get("lines").get(0).get("description").asString()).isEqualTo("Alpha Arbutin Serum");
		assertThat(invoice.get("lines").get(0).get("unitPrice").asString()).isEqualTo("2000.00");
		assertThat(invoice.get("total").asString()).isEqualTo("2000.00");
		jdbc.update("UPDATE products SET price = price - 1000, name = replace(name, ' (renamed)', '')");
	}

	@Test
	void anInvoiceDoesNotChangeWhenItsOrdersItemsChangeLater() throws Exception {
		long order = order("COMPLETED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		long invoice = invoiceFor(order);

		jdbc.update("UPDATE order_items SET unit_price = 1.00, line_total = 1.00, product_name = 'Changed' WHERE order_id = ?", order);
		JsonNode detail = body(ownerGet(INVOICES + "/" + invoice));

		assertThat(detail.get("lines").get(0).get("description").asString()).isEqualTo("Alpha Arbutin Serum");
		assertThat(detail.get("lines").get(0).get("unitPrice").asString()).isEqualTo("2000.00");
		assertThat(detail.get("total").asString()).isEqualTo("2000.00");
	}

	// --- the discount ----------------------------------------------------------------------------------------------------

	@Test
	void aDiscountComesOffTheTotalAndIsShownSeparately() throws Exception {
		long order = order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 3));

		JsonNode invoice = body(postJson(INVOICES, Map.of("orderId", order, "discount", "500.50")));

		assertThat(invoice.get("subtotal").asString()).isEqualTo("6000.00");
		assertThat(invoice.get("discount").asString()).isEqualTo("500.50");
		assertThat(invoice.get("total").asString()).isEqualTo("5499.50");
		assertThat(invoice.get("balance").asString()).isEqualTo("5499.50");
	}

	@Test
	void aDiscountAsANumberOrLeftOutIsFine() throws Exception {
		JsonNode asNumber = body(postJson(INVOICES, Map.of("orderId", anOrder("PLACED"), "discount", 500)));
		JsonNode leftOut = body(createFor(anOrder("PLACED")));

		assertThat(asNumber.get("discount").asString()).isEqualTo("500.00");
		assertThat(asNumber.get("total").asString()).isEqualTo("1500.00");
		assertThat(leftOut.get("discount").asString()).isEqualTo("0.00");
	}

	@Test
	void aDiscountThatIsNegativeTooPreciseOrNotANumberIs400OnTheDiscount() throws Exception {
		long order = anOrder("PLACED");

		for (Object bad : new Object[] { "-1.00", "10.005", "12345678901.00" }) {
			Reply reply = postJson(INVOICES, Map.of("orderId", order, "discount", bad));

			assertThat(reply.status()).as("discount " + bad).isEqualTo(400);
			assertThat(fieldsIn(body(reply))).as("discount " + bad).contains("discount");
		}
		// Not a number at all is an unreadable body, which the API answers with 400 and no field (as for any malformed JSON).
		assertThat(postJson(INVOICES, Map.of("orderId", order, "discount", "abc")).status()).isEqualTo(400);
		assertThat(invoiceCount()).isZero();
	}

	@Test
	void aDiscountOfTheWholeAmountOrMoreIs400BecauseAnInvoiceMustBeForSomething() throws Exception {
		long order = anOrder("PLACED");

		for (String bad : new String[] { "2000.00", "2000.01", "9999999.00" }) {
			Reply reply = postJson(INVOICES, Map.of("orderId", order, "discount", bad));

			assertThat(reply.status()).as("discount " + bad).isEqualTo(400);
			assertThat(fieldsIn(body(reply))).as("discount " + bad).containsExactly("discount");
		}
		assertThat(postJson(INVOICES, Map.of("orderId", order, "discount", "1999.99")).status()).isEqualTo(201);
	}

	// --- which orders may be invoiced ------------------------------------------------------------------------------------

	@Test
	void anOrderInAnyStatusButCancelledMayBeInvoiced() throws Exception {
		for (String status : new String[] { "PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED" }) {
			assertThat(createFor(anOrder(status)).status()).as(status).isEqualTo(201);
		}
	}

	@Test
	void aCancelledOrderCannotBeInvoiced() throws Exception {
		long order = anOrder("CANCELLED");

		Reply reply = createFor(order);

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("INVALID_STATUS_TRANSITION");
		assertThat(body(reply).get("message").asString()).isEqualTo("A cancelled order cannot be invoiced.");
		assertThat(invoiceCount()).isZero();
	}

	@Test
	void anOrderWithNothingToChargeCannotBeInvoiced() throws Exception {
		long free = order("COMPLETED", "0.00", item("A gift", "0.00", 1));
		long empty = order("COMPLETED", "0.00");

		for (long order : new long[] { free, empty }) {
			Reply reply = createFor(order);

			assertThat(reply.status()).isEqualTo(409);
			assertThat(body(reply).get("code").asString()).isEqualTo("NOTHING_TO_INVOICE");
		}
		assertThat(invoiceCount()).isZero();
	}

	// --- the number ------------------------------------------------------------------------------------------------------

	@Test
	void numbersGoUpOneInvoiceAfterAnotherAndAreNeverReusedEvenAfterAVoid() throws Exception {
		long order = anOrder("CONFIRMED");
		JsonNode first = body(createFor(order));
		JsonNode second = body(createFor(anOrder("CONFIRMED")));
		markVoid(first.get("id").asLong(), "Wrong customer");
		JsonNode replacement = body(createFor(order));

		long a = Long.parseLong(first.get("invoiceNo").asString().substring(3));
		long b = Long.parseLong(second.get("invoiceNo").asString().substring(3));
		long c = Long.parseLong(replacement.get("invoiceNo").asString().substring(3));
		assertThat(b).isGreaterThan(a);
		assertThat(c).isGreaterThan(b);
		assertThat(replacement.get("invoiceNo").asString()).isNotEqualTo(first.get("invoiceNo").asString());
	}

	@Test
	void theNumberHasAtLeastFourDigits() throws Exception {
		assertThat(body(createFor(anOrder("PLACED"))).get("invoiceNo").asString()).matches("HC-\\d{4,}");
		jdbc.queryForObject("SELECT setval('invoice_no_seq', 99, true)", Long.class);

		assertThat(body(createFor(anOrder("PLACED"))).get("invoiceNo").asString()).isEqualTo("HC-0100");
		jdbc.queryForObject("SELECT setval('invoice_no_seq', 9999, true)", Long.class);
		assertThat(body(createFor(anOrder("PLACED"))).get("invoiceNo").asString()).isEqualTo("HC-10000");
	}

	// --- one live invoice for an order -------------------------------------------------------------------------------------

	@Test
	void aSecondInvoiceForTheSameOrderIs409AndAVoidOneFreesTheOrder() throws Exception {
		long order = anOrder("CONFIRMED");
		long first = invoiceFor(order);

		Reply second = createFor(order);

		assertThat(second.status()).isEqualTo(409);
		assertThat(body(second).get("code").asString()).isEqualTo("INVOICE_EXISTS");
		assertThat(invoiceCountFor(jdbc.queryForObject("SELECT customer_id FROM orders WHERE id = ?", Long.class, order))).isEqualTo(1);
		markVoid(first, "Issued in error");
		assertThat(createFor(order).status()).isEqualTo(201);
	}

	@Test
	void severalInvoicesForOneOrderAtOnceLeaveExactlyOne() throws Exception {
		for (int round = 0; round < 3; round++) {
			long order = order("CONFIRMED", "450.00", item("Alpha Arbutin Serum", "2000.00", 1), item("Pimple Care Cream", "3000.00", 2));
			List<Callable<Reply>> calls = new ArrayList<>();
			for (int index = 0; index < 6; index++) {
				calls.add(() -> createFor(order));
			}

			List<Reply> replies = atTheSameTime(calls);

			List<Integer> statuses = replies.stream().map(Reply::status).toList();
			assertThat(statuses.stream().filter(status -> status == 201).count()).as("round %d: %s", round, statuses).isEqualTo(1);
			assertThat(statuses.stream().filter(status -> status == 409).count()).as("round %d: %s", round, statuses).isEqualTo(5);
			String winner = null;
			for (Reply reply : replies) {
				if (reply.status() == 201) {
					winner = body(reply).get("invoiceNo").asString();
				}
			}
			// The order's row is locked, so each loser waits, then sees the winner's invoice and names it. Without the lock they would
			// only be stopped by the database's unique index and could not say which invoice it was.
			for (Reply reply : replies) {
				if (reply.status() == 409) {
					assertThat(body(reply).get("code").asString()).isEqualTo("INVOICE_EXISTS");
					assertThat(body(reply).get("message").asString()).as("round %d", round).contains(winner);
				}
			}
			long customer = jdbc.queryForObject("SELECT customer_id FROM orders WHERE id = ?", Long.class, order);
			assertThat(invoiceCountFor(customer)).isEqualTo(1);
			assertThat(jdbc.queryForObject("SELECT count(*) FROM invoice_lines WHERE invoice_id IN (SELECT id FROM invoices WHERE customer_id = ?)",
					Integer.class, customer)).as("only the winner's lines are kept").isEqualTo(3);
		}
	}

	// --- what the request must say ---------------------------------------------------------------------------------------

	@Test
	void anOrderThatDoesNotExistIs400OnOrderId() throws Exception {
		Reply reply = createFor(999_999_999L);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldsIn(body(reply))).containsExactly("orderId");
	}

	@Test
	void aRequestForNoSourceOrForTwoIs400() throws Exception {
		long order = anOrder("PLACED");
		long appointment = consultation("COMPLETED", service("Zz Test Peel", "1500.00", "TREATMENT"));

		Reply neither = postJson(INVOICES, Map.of("discount", "0.00"));
		Reply both = postJson(INVOICES, Map.of("orderId", order, "appointmentId", appointment));

		assertThat(neither.status()).isEqualTo(400);
		assertThat(fieldsIn(body(neither))).containsExactly("orderId");
		assertThat(both.status()).isEqualTo(400);
		assertThat(fieldsIn(body(both))).containsExactly("appointmentId");
		assertThat(invoiceCount()).isZero();
	}

	@Test
	void aBodyThatIsNotJsonOrHasTheWrongTypesIs400() throws Exception {
		assertThat(http.post(INVOICES, "not json", owner.headers()).status()).isEqualTo(400);
		assertThat(http.post(INVOICES, "{\"orderId\": \"abc\"}", owner.headers()).status()).isEqualTo(400);
		assertThat(http.post(INVOICES, "", owner.headers()).status()).isEqualTo(400);
		assertThat(invoiceCount()).isZero();
	}
}
