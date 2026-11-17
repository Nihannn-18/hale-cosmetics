package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import jakarta.persistence.EntityManagerFactory;
import lk.halecosmetics.backend.TestHttp;
import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// POST /api/v1/orders/quote : the cart page asks "what would this cost?" and gets every price and total from the server
// (rule R7: the browser never adds up prices). It is calculated by the same code that places an order, so the total shown
// is the total charged. Nothing is saved. A delivery fee of Rs. 450 is set here so delivery and collection differ.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = { "hale.delivery.flat-fee=450",
		"hale.bank.name=", "hale.bank.account-name=", "hale.bank.account-number=",
		"hale.rate-limit.order-per-hour=1000", "hale.rate-limit.quote-per-minute=1000",
		"spring.jpa.properties.hibernate.generate_statistics=true" })
class OrderQuoteTests extends OrderTestBase {

	private static final String QUOTE = ORDERS + "/quote";

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private static Map<String, Object> cart(String fulfilment, List<Map<String, Object>> items) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("fulfilmentType", fulfilment);
		body.put("items", items);
		return body;
	}

	private Reply quote(Map<String, Object> body) throws Exception {
		return http.postWithCsrf(QUOTE, json.writeValueAsString(body));
	}

	// --- what a quote says -----------------------------------------------------------------------------------------

	@Test
	void aQuoteHasEachLineTheSubtotalTheFeeAndTheTotal() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1750.50");

		Reply reply = quote(cart("COLLECTION", List.of(line(serum, 2), line(cream, 1))));

		assertThat(reply.status()).isEqualTo(200);
		JsonNode quote = body(reply);
		assertThat(quote.get("fulfilmentType").asString()).isEqualTo("COLLECTION");
		assertThat(quote.get("items")).hasSize(2);
		JsonNode first = quote.get("items").get(0);
		assertThat(first.get("productId").asLong()).isEqualTo(serum);
		assertThat(first.get("productName").asString()).isEqualTo("Zz Test Serum");
		assertThat(first.get("unitPrice").asString()).isEqualTo("2000.00");
		assertThat(first.get("quantity").asInt()).isEqualTo(2);
		assertThat(first.get("lineTotal").asString()).isEqualTo("4000.00");
		assertThat(first.get("available").asBoolean()).isTrue();
		assertThat(quote.get("items").get(1).get("lineTotal").asString()).isEqualTo("1750.50");
		assertThat(quote.get("subtotal").asString()).isEqualTo("5750.50");
		assertThat(quote.get("deliveryFee").asString()).isEqualTo("0.00");
		assertThat(quote.get("total").asString()).isEqualTo("5750.50");
		assertThat(quote.get("canOrder").asBoolean()).isTrue();
	}

	@Test
	void deliveryAddsTheFlatFeeAndCollectionDoesNot() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		JsonNode delivery = body(quote(cart("DELIVERY", List.of(line(serum, 2)))));
		JsonNode collection = body(quote(cart("COLLECTION", List.of(line(serum, 2)))));

		assertThat(delivery.get("subtotal").asString()).isEqualTo("4000.00");
		assertThat(delivery.get("deliveryFee").asString()).isEqualTo("450.00");
		assertThat(delivery.get("total").asString()).isEqualTo("4450.00");
		assertThat(collection.get("deliveryFee").asString()).isEqualTo("0.00");
		assertThat(collection.get("total").asString()).isEqualTo("4000.00");
	}

	@Test
	void r7_aPriceTotalOrFeeTheClientSendsIsIgnored() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> tampered = line(serum, 2);
		tampered.put("unitPrice", "1.00");
		tampered.put("lineTotal", "2.00");
		tampered.put("productName", "Free serum");
		Map<String, Object> body = cart("DELIVERY", List.of(tampered));
		body.put("subtotal", "1.00");
		body.put("deliveryFee", "0.00");
		body.put("total", "1.00");

		JsonNode quote = body(quote(body));

		assertThat(quote.get("items").get(0).get("unitPrice").asString()).isEqualTo("2000.00");
		assertThat(quote.get("items").get(0).get("productName").asString()).isEqualTo("Zz Test Serum");
		assertThat(quote.get("deliveryFee").asString()).isEqualTo("450.00");
		assertThat(quote.get("total").asString()).isEqualTo("4450.00");
	}

	@Test
	void r7_theQuoteIsExactlyWhatThePlacedOrderCosts() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1750.50");
		long soap = product("Zz Test Soap", "333.33");

		for (String fulfilment : List.of("COLLECTION", "DELIVERY")) {
			List<Map<String, Object>> items = List.of(line(serum, 3), line(cream, 2), line(soap, 7), line(serum, 1));
			JsonNode quoted = body(quote(cart(fulfilment, items)));
			Map<String, Object> order = orderBody(uniqueEmail(), items);
			order.put("fulfilmentType", fulfilment);
			order.put("deliveryAddress", "12 Galle Road, Panadura");

			JsonNode placed = body(place(order));

			assertThat(placed.get("subtotal").asString()).as(fulfilment).isEqualTo(quoted.get("subtotal").asString());
			assertThat(placed.get("deliveryFee").asString()).as(fulfilment).isEqualTo(quoted.get("deliveryFee").asString());
			assertThat(placed.get("total").asString()).as(fulfilment).isEqualTo(quoted.get("total").asString());
			assertThat(placed.get("items")).as(fulfilment).hasSameSizeAs(quoted.get("items"));
			for (int i = 0; i < quoted.get("items").size(); i++) {
				JsonNode quotedLine = quoted.get("items").get(i);
				JsonNode placedLine = placed.get("items").get(i);
				assertThat(placedLine.get("productName").asString()).isEqualTo(quotedLine.get("productName").asString());
				assertThat(placedLine.get("unitPrice").asString()).isEqualTo(quotedLine.get("unitPrice").asString());
				assertThat(placedLine.get("quantity").asInt()).isEqualTo(quotedLine.get("quantity").asInt());
				assertThat(placedLine.get("lineTotal").asString()).isEqualTo(quotedLine.get("lineTotal").asString());
			}
		}
	}

	@Test
	void aQuoteReflectsThePriceRightNowNotWhenTheProductWasAddedToTheCart() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		List<Map<String, Object>> items = List.of(line(serum, 1));
		assertThat(body(quote(cart("COLLECTION", items))).get("total").asString()).isEqualTo("2000.00");

		jdbc.update("UPDATE products SET price = 2500.00 WHERE id = ?", serum);

		assertThat(body(quote(cart("COLLECTION", items))).get("total").asString()).isEqualTo("2500.00");
	}

	@Test
	void theSameProductOnTwoLinesBecomesOneLine() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		JsonNode quote = body(quote(cart("COLLECTION", List.of(line(serum, 2), line(serum, 3)))));

		assertThat(quote.get("items")).hasSize(1);
		assertThat(quote.get("items").get(0).get("quantity").asInt()).isEqualTo(5);
		assertThat(quote.get("total").asString()).isEqualTo("10000.00");
	}

	// --- nothing is saved ------------------------------------------------------------------------------------------

	@Test
	void aQuoteSavesNothingAndUsesNoOrderNumber() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		long ordersBefore = jdbc.queryForObject("SELECT count(*) FROM orders", Long.class);
		long customersBefore = jdbc.queryForObject("SELECT count(*) FROM customers", Long.class);
		Map<String, Object> sequenceBefore = jdbc.queryForMap("SELECT last_value, is_called FROM order_no_seq");

		Reply delivery = quote(cart("DELIVERY", List.of(line(serum, 2))));
		Reply collection = quote(cart("COLLECTION", List.of(line(serum, 1))));

		// Guard against passing for nothing: both quotes worked, so "nothing saved" means something.
		assertThat(delivery.status()).isEqualTo(200);
		assertThat(body(delivery).get("total").asString()).isEqualTo("4450.00");
		assertThat(body(collection).get("total").asString()).isEqualTo("2000.00");
		assertThat(jdbc.queryForObject("SELECT count(*) FROM orders", Long.class)).isEqualTo(ordersBefore);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM customers", Long.class)).isEqualTo(customersBefore);
		assertThat(jdbc.queryForMap("SELECT last_value, is_called FROM order_no_seq")).isEqualTo(sequenceBefore);
	}

	// --- products that cannot be ordered ---------------------------------------------------------------------------

	@Test
	void anUnavailableLineIsFlaggedLeftOutOfTheTotalsAndCanOrderIsFalse() throws Exception {
		long fine = product("Zz Test Serum", "2000.00");
		long retired = product("Zz Test Retired Serum", "1000.00", true, false);
		long soldOut = product("Zz Test Sold Out Serum", "500.00", false, true);

		JsonNode quote = body(quote(cart("DELIVERY",
				List.of(line(fine, 2), line(retired, 1), line(soldOut, 3), line(999_999_999L, 1)))));

		JsonNode lines = quote.get("items");
		assertThat(lines).hasSize(4);
		assertThat(lines.get(0).get("available").asBoolean()).isTrue();
		assertThat(lines.get(1).get("available").asBoolean()).isFalse();
		assertThat(lines.get(1).get("productName").asString()).isEqualTo("Zz Test Retired Serum");
		assertThat(lines.get(2).get("available").asBoolean()).isFalse();
		assertThat(lines.get(2).get("productName").asString()).isEqualTo("Zz Test Sold Out Serum");
		assertThat(lines.get(3).get("available").asBoolean()).isFalse();
		assertThat(lines.get(3).get("productId").asLong()).isEqualTo(999_999_999L);
		assertThat(lines.get(1).get("quantity").asInt()).isEqualTo(1);
		assertThat(lines.get(2).get("quantity").asInt()).isEqualTo(3);
		assertThat(lines.get(3).get("quantity").asInt()).isEqualTo(1);
		for (int i = 1; i < 4; i++) {
			assertThat(lines.get(i).has("unitPrice")).as("line %d has no price", i).isFalse();
			assertThat(lines.get(i).has("lineTotal")).as("line %d has no total", i).isFalse();
		}
		assertThat(lines.get(3).has("productName")).as("an unknown product has no name").isFalse();
		assertThat(quote.get("subtotal").asString()).isEqualTo("4000.00");
		assertThat(quote.get("deliveryFee").asString()).isEqualTo("450.00");
		assertThat(quote.get("total").asString()).isEqualTo("4450.00");
		assertThat(quote.get("canOrder").asBoolean()).isFalse();
	}

	@Test
	void aCartWithNothingOrderableCostsNothingEvenForDelivery() throws Exception {
		long retired = product("Zz Test Retired Serum", "1000.00", true, false);

		JsonNode quote = body(quote(cart("DELIVERY", List.of(line(retired, 2), line(999_999_999L, 1)))));

		assertThat(quote.get("subtotal").asString()).isEqualTo("0.00");
		assertThat(quote.get("deliveryFee").asString()).isEqualTo("0.00");
		assertThat(quote.get("total").asString()).isEqualTo("0.00");
		assertThat(quote.get("canOrder").asBoolean()).isFalse();
	}

	@Test
	void anUnavailableProductIsStillRefusedWhenYouPlaceTheOrder() throws Exception {
		long retired = product("Zz Test Retired Serum", "1000.00", true, false);
		List<Map<String, Object>> items = List.of(line(retired, 1));

		assertThat(quote(cart("COLLECTION", items)).status()).isEqualTo(200);
		Reply placed = place(orderBody(uniqueEmail(), items));

		assertThat(placed.status()).isEqualTo(409);
		assertThat(body(placed).get("code").asString()).isEqualTo("PRODUCT_UNAVAILABLE");
	}

	// --- what is checked on the way in -----------------------------------------------------------------------------

	@Test
	void theSameLimitsAsPlacingAnOrderApply() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		Reply none = quote(cart("COLLECTION", List.of()));
		Reply zero = quote(cart("COLLECTION", List.of(line(serum, 0))));
		Reply tooMany = quote(cart("COLLECTION", List.of(line(serum, 21))));
		Reply mergedTooMany = quote(cart("COLLECTION", List.of(line(serum, 11), line(serum, 10))));
		Reply tooManyLines = quote(cart("COLLECTION", manyLines(21)));

		assertThat(none.status()).isEqualTo(400);
		assertThat(fieldNames(body(none))).contains("items");
		assertThat(zero.status()).isEqualTo(400);
		assertThat(tooMany.status()).isEqualTo(400);
		assertThat(mergedTooMany.status()).isEqualTo(400);
		assertThat(fieldNames(body(mergedTooMany))).contains("items");
		assertThat(tooManyLines.status()).isEqualTo(400);
		assertThat(quote(cart("COLLECTION", List.of(line(serum, 20)))).status()).isEqualTo(200);
		assertThat(quote(cart("COLLECTION", manyLines(20))).status()).isEqualTo(200);
	}

	private static List<Map<String, Object>> manyLines(int count) {
		return java.util.stream.LongStream.range(0, count).mapToObj(index -> line(900_000_001L + index, 1)).toList();
	}

	@Test
	void theFulfilmentChoiceIsRequiredAndChecked() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> missing = cart("COLLECTION", List.of(line(serum, 1)));
		missing.remove("fulfilmentType");

		Reply reply = quote(missing);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("fulfilmentType");
		assertThat(quote(cart("COURIER", List.of(line(serum, 1)))).status()).isEqualTo(400);
		assertThat(quote(cart("COLLECTION", List.of())).status()).isEqualTo(400);
	}

	// --- who may ask -----------------------------------------------------------------------------------------------

	@Test
	void anyoneMayAskWithoutLoggingInAndALoggedInCustomerOrOwnerMayToo() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String body = json.writeValueAsString(cart("COLLECTION", List.of(line(serum, 1))));
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		Session owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);

		assertThat(http.postWithCsrf(QUOTE, body).status()).isEqualTo(200);
		assertThat(http.post(QUOTE, body, customer.headers()).status()).isEqualTo(200);
		assertThat(http.post(QUOTE, body, owner.headers()).status()).isEqualTo(200);
	}

	@Test
	void aRequestWithoutTheCsrfTokenIsRefused() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		Reply reply = http.post(QUOTE, json.writeValueAsString(cart("COLLECTION", List.of(line(serum, 1)))));

		assertThat(reply.status()).isEqualTo(403);
	}

	@Test
	void aGetOnTheQuotePathIsNotAQuote() throws Exception {
		// "quote" is not an order reference: the single-order lookup answers 404 like any unknown reference.
		Reply reply = http.get(QUOTE + "?phone=0771234567");

		assertThat(reply.status()).isEqualTo(404);
	}

	// --- cost ------------------------------------------------------------------------------------------------------

	@Test
	void aQuoteRunsOneQueryHoweverManyLinesTheCartHas() throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		List<Map<String, Object>> many = new ArrayList<>();
		for (int i = 0; i < 8; i++) {
			many.add(line(product("Zz Test Product " + i, "100.00"), 1));
		}
		Map<String, Object> one = cart("COLLECTION", List.of(many.get(0)));
		Map<String, Object> eight = cart("DELIVERY", many);
		String csrf = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");

		statistics.clear();
		Reply replyOne = http.post(QUOTE, json.writeValueAsString(one), "Cookie", TestHttp.cookieHeader(csrf, null),
				"X-XSRF-TOKEN", csrf);
		long queriesForOne = statistics.getPrepareStatementCount();
		statistics.clear();
		Reply replyEight = http.post(QUOTE, json.writeValueAsString(eight), "Cookie", TestHttp.cookieHeader(csrf, null),
				"X-XSRF-TOKEN", csrf);
		long queriesForEight = statistics.getPrepareStatementCount();

		// Guard against passing for nothing: both worked and really ran a query.
		assertThat(replyOne.status()).isEqualTo(200);
		assertThat(body(replyEight).get("items")).hasSize(8);
		assertThat(queriesForOne).isEqualTo(1);
		assertThat(queriesForEight).isEqualTo(1);
	}

}
