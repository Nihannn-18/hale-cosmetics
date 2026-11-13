package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import jakarta.persistence.EntityManagerFactory;
import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions.Session;
import tools.jackson.databind.JsonNode;

// GET /api/v1/orders/{orderNo}?phone= : a guest checks an order with the reference from their confirmation and the
// phone number they ordered with. It needs both, and a miss never says which one was wrong.
class GuestOrderLookupTests extends OrderLookupTestBase {

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private static final String NOT_FOUND_MESSAGE = "No order matches that reference and phone number.";

	// An order placed with the default test customer (phone 0771234567). Returns the placing reply.
	private Reply placeDefaultOrder(String email, long productId, int quantity) throws Exception {
		return place(orderBody(email, List.of(line(productId, quantity))));
	}

	@Test
	void anOrderIsFoundByReferenceAndPhoneAndLooksTheSameAsWhenItWasPlaced() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Reply placed = placeDefaultOrder(uniqueEmail(), serum, 2);
		String orderNo = orderNoOf(placed);

		Reply found = lookup(orderNo, "0771234567");

		assertThat(found.status()).isEqualTo(200);
		assertThat(body(found)).isEqualTo(body(placed));
	}

	@Test
	void thePhoneMayBeTypedAnyWay() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String orderNo = orderNoOf(placeDefaultOrder(uniqueEmail(), serum, 1));

		for (String typed : List.of("0771234567", "077 123 4567", "077-123-4567", "+94 77 123 4567", "94771234567",
				"0094771234567", "  0771234567  ")) {
			assertThat(lookup(orderNo, typed).status()).as("phone typed as '%s'", typed).isEqualTo(200);
		}
	}

	@Test
	void theReferenceMayBeTypedInLowerCase() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String orderNo = orderNoOf(placeDefaultOrder(uniqueEmail(), serum, 1));

		Reply found = lookup(orderNo.toLowerCase(), "0771234567");

		assertThat(found.status()).isEqualTo(200);
		assertThat(body(found).get("orderNo").asString()).isEqualTo(orderNo);
	}

	@Test
	void theReferenceMayHaveSpacesAroundIt() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String orderNo = orderNoOf(placeDefaultOrder(uniqueEmail(), serum, 1));

		Reply found = lookup("%20" + orderNo + "%20", "0771234567");

		assertThat(found.status()).isEqualTo(200);
		assertThat(body(found).get("orderNo").asString()).isEqualTo(orderNo);
	}

	@Test
	void aWrongPhoneFindsNothing() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String orderNo = orderNoOf(placeDefaultOrder(uniqueEmail(), serum, 1));

		Reply reply = lookup(orderNo, "0779999999");

		assertThat(reply.status()).isEqualTo(404);
		assertThat(body(reply).get("code").asString()).isEqualTo("NOT_FOUND");
	}

	@Test
	void aPhoneThatMatchesDoesNotOpenAnOrderThatIsNotTheirs() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String mineEmail = uniqueEmail();
		String theirsEmail = uniqueEmail();
		Map<String, Object> mine = orderBody(mineEmail, List.of(line(serum, 1)));
		mine.put("customer", customer("Nimali Perera", "0771111111", mineEmail));
		Map<String, Object> theirs = orderBody(theirsEmail, List.of(line(serum, 1)));
		theirs.put("customer", customer("Kamal Silva", "0772222222", theirsEmail));
		String mineNo = orderNoOf(place(mine));
		String theirsNo = orderNoOf(place(theirs));

		assertThat(lookup(mineNo, "0771111111").status()).isEqualTo(200);
		assertThat(lookup(theirsNo, "0772222222").status()).isEqualTo(200);
		assertThat(lookup(mineNo, "0772222222").status()).isEqualTo(404);
		assertThat(lookup(theirsNo, "0771111111").status()).isEqualTo(404);
	}

	@Test
	void everyKindOfMissLooksExactlyTheSame() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String orderNo = orderNoOf(placeDefaultOrder(uniqueEmail(), serum, 1));

		List<Reply> misses = List.of(
				lookup(orderNo, "0779999999"),
				lookup("ORD-999999", "0771234567"),
				lookup(orderNo, null),
				lookup(orderNo, ""),
				lookup(orderNo, "   "),
				lookup(orderNo, "not a phone"),
				lookup("not-a-reference", "0771234567"));

		for (Reply miss : misses) {
			assertThat(miss.status()).isEqualTo(404);
			assertThat(miss.body()).isEqualTo(misses.get(0).body());
		}
		JsonNode error = body(misses.get(0));
		assertThat(error.get("code").asString()).isEqualTo("NOT_FOUND");
		assertThat(error.get("message").asString()).isEqualTo(NOT_FOUND_MESSAGE);
		assertThat(error.get("fieldErrors")).isEmpty();
	}

	@Test
	void anOrderOfARegisteredCustomerIsFoundTheSameWay() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session account = loggedInCustomer("94775556666", uniqueEmail());
		String orderNo = orderNoOf(placeAs(account, orderBody(uniqueEmail(), List.of(line(serum, 1)))));

		assertThat(lookup(orderNo, "0775556666").status()).isEqualTo(200);
		assertThat(lookup(orderNo, "0771234567").status()).isEqualTo(404);
	}

	@Test
	void everyOrderResponseHasThePhoneAndForDeliveryTheAddress() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> delivery = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		delivery.put("fulfilmentType", "DELIVERY");
		delivery.put("deliveryAddress", "12 Galle Road, Panadura");
		Reply deliveryPlaced = place(delivery);
		Reply collectionPlaced = placeDefaultOrder(uniqueEmail(), serum, 1);

		JsonNode viaPost = body(deliveryPlaced);
		assertThat(viaPost.get("customerPhone").asString()).isEqualTo("94771234567");
		assertThat(viaPost.get("deliveryAddress").asString()).isEqualTo("12 Galle Road, Panadura");
		JsonNode viaLookup = body(lookup(viaPost.get("orderNo").asString(), "0771234567"));
		assertThat(viaLookup.get("customerPhone").asString()).isEqualTo("94771234567");
		assertThat(viaLookup.get("deliveryAddress").asString()).isEqualTo("12 Galle Road, Panadura");

		JsonNode collection = body(collectionPlaced);
		assertThat(collection.get("customerPhone").asString()).isEqualTo("94771234567");
		assertThat(collection.has("deliveryAddress")).isFalse();
		assertThat(body(lookup(collection.get("orderNo").asString(), "0771234567")).has("deliveryAddress")).isFalse();
	}

	@Test
	void aLookupRunsOneQueryHoweverManyLinesTheOrderHas() throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1000.00");
		long soap = product("Zz Test Soap", "500.00");
		String oneLine = orderNoOf(placeDefaultOrder(uniqueEmail(), serum, 1));
		String threeLines = orderNoOf(
				place(orderBody(uniqueEmail(), List.of(line(serum, 1), line(cream, 1), line(soap, 1)))));

		statistics.clear();
		Reply one = lookup(oneLine, "0771234567");
		long queriesForOneLine = statistics.getPrepareStatementCount();
		statistics.clear();
		Reply three = lookup(threeLines, "0771234567");
		long queriesForThreeLines = statistics.getPrepareStatementCount();

		// Guard against passing for nothing: both lookups worked and really did talk to the database.
		assertThat(one.status()).isEqualTo(200);
		assertThat(body(three).get("items")).hasSize(3);
		assertThat(queriesForOneLine).isPositive();
		// The order, its customer and its lines come back in ONE query (loading the lines separately would cost a second).
		assertThat(queriesForOneLine).isEqualTo(1);
		assertThat(queriesForThreeLines).isEqualTo(1);
	}

	@Test
	void thereIsNoPublicListOfOrders() throws Exception {
		// Only a lookup of one order, with its reference, is public. Asking for the list needs a login.
		assertThat(http.get(ORDERS + "?phone=0771234567").status()).isEqualTo(401);
		assertThat(http.get(ORDERS).status()).isEqualTo(401);
	}

}
