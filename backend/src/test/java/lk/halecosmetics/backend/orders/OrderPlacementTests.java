package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// POST /api/v1/orders over real HTTP: a guest or a logged-in customer places an order, and the server works out
// every price and total itself (rule R7). The flat delivery fee and the bank details have their own test classes,
// because they need their own settings. Here both are set explicitly to "nothing", so a developer's own .env
// (which the app reads) can never change what these tests see.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = { "hale.delivery.flat-fee=0",
		"hale.bank.name=", "hale.bank.account-name=", "hale.bank.account-number=" })
class OrderPlacementTests extends OrderTestBase {

	// --- the order itself, and rule R7 ---------------------------------------------------------------------------

	@Test
	void aGuestOrderIsPlacedWithTotalsTheServerCalculated() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1750.50");

		Reply reply = place(orderBody(uniqueEmail(), List.of(line(serum, 2), line(cream, 1))));

		assertThat(reply.status()).isEqualTo(201);
		JsonNode order = body(reply);
		assertThat(order.get("orderNo").asString()).matches("ORD-\\d{6}");
		assertThat(order.get("status").asString()).isEqualTo("PLACED");
		assertThat(order.get("fulfilmentType").asString()).isEqualTo("COLLECTION");
		assertThat(order.get("paymentPreference").asString()).isEqualTo("CASH");
		assertThat(order.get("items")).hasSize(2);
		JsonNode first = order.get("items").get(0);
		assertThat(first.get("productName").asString()).isEqualTo("Zz Test Serum");
		assertThat(first.get("unitPrice").asString()).isEqualTo("2000.00");
		assertThat(first.get("quantity").asInt()).isEqualTo(2);
		assertThat(first.get("lineTotal").asString()).isEqualTo("4000.00");
		JsonNode second = order.get("items").get(1);
		assertThat(second.get("unitPrice").asString()).isEqualTo("1750.50");
		assertThat(second.get("lineTotal").asString()).isEqualTo("1750.50");
		assertThat(order.get("subtotal").asString()).isEqualTo("5750.50");
		assertThat(order.get("deliveryFee").asString()).isEqualTo("0.00");
		assertThat(order.get("total").asString()).isEqualTo("5750.50");
		assertThat(java.time.Instant.parse(order.get("createdAt").asString()))
				.isBetween(java.time.Instant.now().minusSeconds(60), java.time.Instant.now().plusSeconds(60));
		assertThat(order.has("bankTransferDetails")).isFalse();
	}

	@Test
	void aBankTransferOrderIsStillPlacedWhenTheBankDetailsAreNotSetUpYet() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("paymentPreference", "BANK_TRANSFER");

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(201);
		assertThat(body(reply).get("paymentPreference").asString()).isEqualTo("BANK_TRANSFER");
		assertThat(body(reply).has("bankTransferDetails")).isFalse();
	}

	@Test
	void r7_aTotalOrPriceTheClientSendsIsIgnored() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> tampered = line(serum, 2);
		tampered.put("unitPrice", "1.00");
		tampered.put("lineTotal", "2.00");
		tampered.put("productName", "Free serum");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(tampered));
		body.put("subtotal", "1.00");
		body.put("deliveryFee", "0.00");
		body.put("total", "1.00");

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(201);
		JsonNode order = body(reply);
		assertThat(order.get("total").asString()).isEqualTo("4000.00");
		assertThat(order.get("items").get(0).get("productName").asString()).isEqualTo("Zz Test Serum");
		assertThat(order.get("items").get(0).get("unitPrice").asString()).isEqualTo("2000.00");
		assertThat((BigDecimal) orderRow(order.get("orderNo").asString()).get("total"))
				.isEqualByComparingTo("4000.00");
	}

	@Test
	void r7_aLaterPriceOrNameChangeDoesNotAlterAnExistingOrder() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String orderNo = body(place(orderBody(uniqueEmail(), List.of(line(serum, 2))))).get("orderNo").asString();

		jdbc.update("UPDATE products SET price = 9999.00, name = 'Zz Test Renamed' WHERE id = ?", serum);

		Map<String, Object> item = jdbc.queryForMap("""
				SELECT i.product_name, i.unit_price, i.line_total FROM order_items i
				JOIN orders o ON o.id = i.order_id WHERE o.order_no = ?""", orderNo);
		assertThat(item.get("product_name")).isEqualTo("Zz Test Serum");
		assertThat((BigDecimal) item.get("unit_price")).isEqualByComparingTo("2000.00");
		assertThat((BigDecimal) item.get("line_total")).isEqualByComparingTo("4000.00");
		assertThat((BigDecimal) orderRow(orderNo).get("total")).isEqualByComparingTo("4000.00");
	}

	@Test
	void theSameProductOnTwoLinesBecomesOneLine() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		Reply reply = place(orderBody(uniqueEmail(), List.of(line(serum, 2), line(serum, 3))));

		assertThat(reply.status()).isEqualTo(201);
		assertThat(body(reply).get("items")).hasSize(1);
		assertThat(body(reply).get("items").get(0).get("quantity").asInt()).isEqualTo(5);
		assertThat(body(reply).get("total").asString()).isEqualTo("10000.00");
	}

	@Test
	void orderNumbersCountUpAndAreNeverShared() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String email = uniqueEmail();

		long first = numberOf(place(orderBody(email, List.of(line(serum, 1)))));
		long second = numberOf(place(orderBody(email, List.of(line(serum, 1)))));
		long third = numberOf(place(orderBody(email, List.of(line(serum, 1)))));

		assertThat(first).isLessThan(second);
		assertThat(second).isLessThan(third);
	}

	private long numberOf(Reply reply) throws Exception {
		assertThat(reply.status()).isEqualTo(201);
		return Long.parseLong(body(reply).get("orderNo").asString().substring("ORD-".length()));
	}

	// --- delivery and collection ---------------------------------------------------------------------------------

	@Test
	void aDeliveryOrderNeedsAnAddress() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String email = uniqueEmail();
		Map<String, Object> body = orderBody(email, List.of(line(serum, 1)));
		body.put("fulfilmentType", "DELIVERY");

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
		assertThat(fieldNames(body(reply))).contains("deliveryAddress");
		assertThat(countOrdersOf(email)).isZero();
		assertThat(countCustomers(email)).isZero();
	}

	@Test
	void anAddressOfOnlySpacesCountsAsMissing() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("fulfilmentType", "DELIVERY");
		body.put("deliveryAddress", "    ");

		assertThat(place(body).status()).isEqualTo(400);
	}

	@Test
	void aDeliveryOrderKeepsItsAddressWithoutTheSpacesAroundIt() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("fulfilmentType", "DELIVERY");
		body.put("deliveryAddress", "  12 Galle Road, Panadura  ");

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(201);
		assertThat(orderRow(body(reply).get("orderNo").asString()).get("delivery_address"))
				.isEqualTo("12 Galle Road, Panadura");
	}

	@Test
	void aCollectionOrderKeepsNoAddressEvenIfOneWasSent() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("deliveryAddress", "12 Galle Road, Panadura");

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(201);
		assertThat(orderRow(body(reply).get("orderNo").asString()).get("delivery_address")).isNull();
	}

	// --- products that cannot be ordered -------------------------------------------------------------------------

	@Test
	void anInactiveProductIsRefusedAndNothingIsSaved() throws Exception {
		long retired = product("Zz Test Retired Serum", "2000.00", true, false);
		String email = uniqueEmail();

		Reply reply = place(orderBody(email, List.of(line(retired, 1))));

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("PRODUCT_UNAVAILABLE");
		assertThat(body(reply).get("message").asString()).contains("Zz Test Retired Serum");
		assertThat(countOrdersOf(email)).isZero();
		assertThat(countCustomers(email)).isZero();
	}

	@Test
	void anOutOfStockProductIsRefused() throws Exception {
		long empty = product("Zz Test Sold Out Serum", "2000.00", false, true);

		Reply reply = place(orderBody(uniqueEmail(), List.of(line(empty, 1))));

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("PRODUCT_UNAVAILABLE");
		assertThat(body(reply).get("message").asString()).contains("Zz Test Sold Out Serum");
	}

	@Test
	void aProductThatDoesNotExistIsRefusedTheSameWay() throws Exception {
		Reply reply = place(orderBody(uniqueEmail(), List.of(line(999_999_999L, 1))));

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("PRODUCT_UNAVAILABLE");
	}

	@Test
	void severalUnavailableProductsAreAllNamedInOneMessage() throws Exception {
		long retired = product("Zz Test Retired Serum", "2000.00", true, false);
		long empty = product("Zz Test Sold Out Serum", "1000.00", false, true);

		Reply reply = place(orderBody(uniqueEmail(), List.of(line(retired, 1), line(empty, 1))));

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("message").asString())
				.isEqualTo("Zz Test Retired Serum, Zz Test Sold Out Serum are not available right now.");
	}

	@Test
	void oneUnavailableProductStopsTheWholeOrderAndSavesNothing() throws Exception {
		long fine = product("Zz Test Serum", "2000.00");
		long retired = product("Zz Test Retired Serum", "1000.00", true, false);
		String email = uniqueEmail();

		Reply reply = place(orderBody(email, List.of(line(fine, 1), line(retired, 1))));

		assertThat(reply.status()).isEqualTo(409);
		assertThat(countOrdersOf(email)).isZero();
		assertThat(countCustomers(email)).isZero();
	}

	// --- what is checked on the way in ---------------------------------------------------------------------------

	@Test
	void anOrderWithNoItemsIsRefused() throws Exception {
		Reply reply = place(orderBody(uniqueEmail(), List.of()));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("items");
	}

	@Test
	void aQuantityOfZeroOrMoreThanTwentyIsRefused() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		assertThat(place(orderBody(uniqueEmail(), List.of(line(serum, 0)))).status()).isEqualTo(400);
		assertThat(place(orderBody(uniqueEmail(), List.of(line(serum, -1)))).status()).isEqualTo(400);
		Reply tooMany = place(orderBody(uniqueEmail(), List.of(line(serum, 21))));
		assertThat(tooMany.status()).isEqualTo(400);
		assertThat(fieldNames(body(tooMany)).toString()).contains("quantity");
		assertThat(place(orderBody(uniqueEmail(), List.of(line(serum, 20)))).status()).isEqualTo(201);
	}

	@Test
	void twentyDifferentProductsAreAllowedButTwentyOneAreNot() throws Exception {
		// Ids that do not exist: the product check says 409 only if the count itself was accepted (it is checked first).
		Reply twenty = place(orderBody(uniqueEmail(), manyLines(20)));
		assertThat(twenty.status()).isEqualTo(409);

		Reply twentyOne = place(orderBody(uniqueEmail(), manyLines(21)));

		assertThat(twentyOne.status()).isEqualTo(400);
		assertThat(fieldNames(body(twentyOne))).contains("items");
	}

	private static List<Map<String, Object>> manyLines(int count) {
		return java.util.stream.LongStream.range(0, count).mapToObj(index -> line(900_000_001L + index, 1)).toList();
	}

	@Test
	void twoLinesOfOneProductMayAddUpToTwentyButNotToMore() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		assertThat(place(orderBody(uniqueEmail(), List.of(line(serum, 10), line(serum, 10)))).status()).isEqualTo(201);
		Reply reply = place(orderBody(uniqueEmail(), List.of(line(serum, 11), line(serum, 10))));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("items");
	}

	@Test
	void aGuestMustGiveNameEmailAndPhone() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.remove("customer");

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("customer");
	}

	@Test
	void everyBrokenCustomerFieldIsReportedAtOnce() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("customer", customer("   ", "not a phone", "not-an-email"));

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("customer.fullName", "customer.phone", "customer.email");
	}

	@Test
	void theFulfilmentAndPaymentChoicesAreRequiredAndChecked() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> missing = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		missing.remove("fulfilmentType");
		missing.remove("paymentPreference");

		Reply reply = place(missing);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("fulfilmentType", "paymentPreference");

		Map<String, Object> unknown = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		unknown.put("paymentPreference", "CARD");
		assertThat(place(unknown).status()).isEqualTo(400);
	}

	@Test
	void theNotesAreLimitedToOneThousandCharacters() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("notes", "x".repeat(1001));

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("notes");
		body.put("notes", "x".repeat(1000));
		assertThat(place(body).status()).isEqualTo(201);
	}

	@Test
	void notesOfOnlySpacesAreNotSaved() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("notes", "   ");

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(201);
		assertThat(orderRow(body(reply).get("orderNo").asString()).get("notes")).isNull();
	}

	@Test
	void anAddressOfMoreThanFiveHundredCharactersIsRefused() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("fulfilmentType", "DELIVERY");
		body.put("deliveryAddress", "x".repeat(501));

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("deliveryAddress");
		body.put("deliveryAddress", "x".repeat(500));
		assertThat(place(body).status()).isEqualTo(201);
	}

	@Test
	void aRequestWithoutTheCsrfTokenIsRefused() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		Reply reply = http.post(ORDERS, json.writeValueAsString(orderBody(uniqueEmail(), List.of(line(serum, 1)))));

		assertThat(reply.status()).isEqualTo(403);
	}

	// --- who the customer is -------------------------------------------------------------------------------------

	@Test
	void theCustomerIsSavedWithPhoneAndEmailInOneStandardForm() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String email = "nimali-" + java.util.UUID.randomUUID() + TEST_EMAIL_DOMAIN;
		String typedEmail = "  " + email.replace("nimali-", "NIMALI-") + "  ";
		Map<String, Object> body = orderBody(email, List.of(line(serum, 1)));
		body.put("customer", customer("  Nimali Perera  ", "077 123 4567", typedEmail));

		assertThat(place(body).status()).isEqualTo(201);

		Map<String, Object> saved = jdbc.queryForMap("SELECT * FROM customers WHERE lower(email) = lower(?)", email);
		assertThat(saved.get("phone")).isEqualTo("94771234567");
		assertThat(saved.get("email")).isEqualTo(email);
		assertThat(saved.get("full_name")).isEqualTo("Nimali Perera");
		assertThat(saved.get("user_id")).isNull();
	}

	@Test
	void aReturningGuestKeepsOneCustomerRecord() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String email = uniqueEmail();

		place(orderBody(email, List.of(line(serum, 1))));
		place(orderBody(email, List.of(line(serum, 1))));

		assertThat(countCustomers(email)).isEqualTo(1);
		assertThat(countOrdersOf(email)).isEqualTo(2);
	}

	@Test
	void thePhoneTypedAnotherWayAndTheEmailInAnotherCaseStillMatch() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String email = uniqueEmail();
		Map<String, Object> first = orderBody(email, List.of(line(serum, 1)));
		first.put("customer", customer("Nimali Perera", "0771234567", email));
		Map<String, Object> second = orderBody(email, List.of(line(serum, 1)));
		second.put("customer", customer("Nimali Perera", "+94 77 123 4567", email.replace("guest-", "GUEST-")));

		place(first);
		place(second);

		assertThat(countCustomers(email)).isEqualTo(1);
		assertThat(countOrdersOf(email)).isEqualTo(2);
	}

	@Test
	void aDifferentEmailOrAPhoneMakesANewRecord() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String email = uniqueEmail();
		String otherEmail = uniqueEmail();
		Map<String, Object> first = orderBody(email, List.of(line(serum, 1)));
		Map<String, Object> differentEmail = orderBody(otherEmail, List.of(line(serum, 1)));
		Map<String, Object> differentPhone = orderBody(email, List.of(line(serum, 1)));
		differentPhone.put("customer", customer("Nimali Perera", "0779999999", email));

		place(first);
		place(differentEmail);
		place(differentPhone);

		assertThat(countCustomers(otherEmail)).isEqualTo(1);
		assertThat(countCustomers(email)).isEqualTo(2);
	}

	@Test
	void aGuestNeverJoinsTheRecordOfARegisteredAccount() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String email = uniqueEmail();
		Session session = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		long accountCustomer = linkedCustomerFor(session, "Account Holder", "94771234567", email);

		Reply reply = place(orderBody(email, List.of(line(serum, 1))));

		assertThat(reply.status()).isEqualTo(201);
		long customerOfTheOrder = (Long) orderRow(body(reply).get("orderNo").asString()).get("customer_id");
		assertThat(customerOfTheOrder).isNotEqualTo(accountCustomer);
		assertThat(countCustomers(email)).isEqualTo(2);
		assertThat(ordersOfCustomer(accountCustomer)).isZero();
	}

	@Test
	void aLoggedInCustomerOrdersAsTheirOwnRecordAndTheCustomerBlockIsIgnored() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String accountEmail = uniqueEmail();
		String typedEmail = uniqueEmail();
		Session session = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		long accountCustomer = linkedCustomerFor(session, "Account Holder", "94771234567", accountEmail);
		Map<String, Object> body = orderBody(typedEmail, List.of(line(serum, 1)));

		Reply reply = placeAs(session, body);

		assertThat(reply.status()).isEqualTo(201);
		assertThat((Long) orderRow(body(reply).get("orderNo").asString()).get("customer_id")).isEqualTo(accountCustomer);
		assertThat(countCustomers(typedEmail)).isZero();
	}

	@Test
	void aLoggedInCustomerNeedsNoCustomerBlock() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session session = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		long accountCustomer = linkedCustomerFor(session, "Account Holder", "94771234567", uniqueEmail());
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.remove("customer");

		Reply reply = placeAs(session, body);

		assertThat(reply.status()).isEqualTo(201);
		assertThat(ordersOfCustomer(accountCustomer)).isEqualTo(1);
	}

	@Test
	void anOwnerWhoIsLoggedInOrdersLikeAGuest() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String email = uniqueEmail();
		Session owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);

		Reply reply = placeAs(owner, orderBody(email, List.of(line(serum, 1))));

		assertThat(reply.status()).isEqualTo(201);
		assertThat(countOrdersOf(email)).isEqualTo(1);
		Map<String, Object> asked = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		asked.remove("customer");
		assertThat(placeAs(owner, asked).status()).isEqualTo(400);
	}

	@Test
	void anAccountThatWasSwitchedOffOrdersLikeAGuest() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String guestEmail = uniqueEmail();
		Session session = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		long accountCustomer = linkedCustomerFor(session, "Account Holder", "94771234567", uniqueEmail());
		jdbc.update("UPDATE users SET enabled = false WHERE id = (SELECT user_id FROM customers WHERE id = ?)",
				accountCustomer);

		Reply reply = placeAs(session, orderBody(guestEmail, List.of(line(serum, 1))));

		assertThat(reply.status()).isEqualTo(201);
		assertThat(ordersOfCustomer(accountCustomer)).isZero();
		assertThat(countOrdersOf(guestEmail)).isEqualTo(1);
	}

	// A customer record for the logged-in user, the way registration makes one.
	private long linkedCustomerFor(Session session, String name, String phone, String email) throws Exception {
		long userId = body(http.get("/api/v1/auth/me", session.headers())).get("userId").asLong();
		return jdbc.queryForObject("""
				INSERT INTO customers (user_id, full_name, phone, email) VALUES (?, ?, ?, ?) RETURNING id""", Long.class,
				userId, name, phone, email);
	}

	private long ordersOfCustomer(long customerId) {
		return jdbc.queryForObject("SELECT count(*) FROM orders WHERE customer_id = ?", Long.class, customerId);
	}

}
