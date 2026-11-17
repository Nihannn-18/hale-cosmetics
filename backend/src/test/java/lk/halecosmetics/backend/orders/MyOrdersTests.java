package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import jakarta.persistence.EntityManagerFactory;
import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// GET /api/v1/me/orders and /api/v1/me/orders/{orderNo}: a logged-in customer's own order history. Only their own
// customer record's orders, never anyone else's, and never the guest orders of people without an account.
class MyOrdersTests extends OrderLookupTestBase {

	private static final String LIST = "/api/v1/me/orders";

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private String placeFor(Session session, long productId) throws Exception {
		return orderNoOf(placeAs(session, orderBody(uniqueEmail(), List.of(line(productId, 1)))));
	}

	private static List<String> orderNos(JsonNode page) {
		List<String> numbers = new ArrayList<>();
		page.get("items").forEach(item -> numbers.add(item.get("orderNo").asString()));
		return numbers;
	}

	// --- who may ask ---------------------------------------------------------------------------------------------

	@Test
	void withoutALoginTheAnswerIs401() throws Exception {
		assertThat(http.get(LIST).status()).isEqualTo(401);
		assertThat(http.get(LIST + "/ORD-000001").status()).isEqualTo(401);
	}

	@Test
	void anOwnerIsRefusedWith403() throws Exception {
		Session owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);

		assertThat(asCustomer(owner, LIST).status()).isEqualTo(403);
		assertThat(asCustomer(owner, LIST + "/ORD-000001").status()).isEqualTo(403);
	}

	@Test
	void anAccountThatWasSwitchedOffIsTreatedAsLoggedOut() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		String orderNo = placeFor(mine, serum);
		long userId = body(http.get("/api/v1/auth/me", mine.headers())).get("userId").asLong();
		jdbc.update("UPDATE users SET enabled = false WHERE id = ?", userId);

		assertThat(asCustomer(mine, LIST).status()).isEqualTo(401);
		assertThat(asCustomer(mine, LIST + "/" + orderNo).status()).isEqualTo(401);
	}

	// --- the history ---------------------------------------------------------------------------------------------

	@Test
	void theHistoryHasOnlyMyOrdersNewestFirstAsShortSummaries() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		Session someoneElse = loggedInCustomer("94772222222", uniqueEmail());
		String first = placeFor(mine, serum);
		String second = placeFor(mine, serum);
		String third = placeFor(mine, serum);
		String theirs = placeFor(someoneElse, serum);
		String aGuestsOrder = orderNoOf(place(orderBody(uniqueEmail(), List.of(line(serum, 1)))));

		Reply reply = asCustomer(mine, LIST);

		assertThat(reply.status()).isEqualTo(200);
		JsonNode page = body(reply);
		assertThat(orderNos(page)).containsExactly(third, second, first).doesNotContain(theirs, aGuestsOrder);
		assertThat(page.get("page").asInt()).isZero();
		assertThat(page.get("size").asInt()).isEqualTo(20);
		assertThat(page.get("totalItems").asInt()).isEqualTo(3);
		assertThat(page.get("totalPages").asInt()).isEqualTo(1);
		JsonNode summary = page.get("items").get(0);
		assertThat(summary.get("status").asString()).isEqualTo("PLACED");
		assertThat(summary.get("fulfilmentType").asString()).isEqualTo("COLLECTION");
		assertThat(summary.get("total").asString()).isEqualTo("2000.00");
		assertThat(Instant.parse(summary.get("createdAt").asString()))
				.isBetween(Instant.now().minusSeconds(60), Instant.now().plusSeconds(60));
		List<String> keys = new ArrayList<>();
		summary.propertyNames().forEach(keys::add);
		assertThat(keys).containsExactlyInAnyOrder("orderNo", "status", "fulfilmentType", "total", "createdAt",
				"itemsSummary");
	}

	@Test
	void theHistoryShowsTheTotalWithTheDeliveryFeeAndHowTheOrderGoes() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("fulfilmentType", "DELIVERY");
		body.put("deliveryAddress", "12 Galle Road, Panadura");
		orderNoOf(placeAs(mine, body));

		JsonNode summary = body(asCustomer(mine, LIST)).get("items").get(0);

		assertThat(summary.get("fulfilmentType").asString()).isEqualTo("DELIVERY");
		assertThat(summary.get("total").asString()).isEqualTo("2450.00");
	}

	@Test
	void theHistoryIsPaged() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		String first = placeFor(mine, serum);
		String second = placeFor(mine, serum);
		String third = placeFor(mine, serum);

		JsonNode firstPage = body(asCustomer(mine, LIST + "?page=0&size=2"));
		JsonNode secondPage = body(asCustomer(mine, LIST + "?page=1&size=2"));

		assertThat(orderNos(firstPage)).containsExactly(third, second);
		assertThat(firstPage.get("totalItems").asInt()).isEqualTo(3);
		assertThat(firstPage.get("totalPages").asInt()).isEqualTo(2);
		assertThat(orderNos(secondPage)).containsExactly(first);
		assertThat(secondPage.get("page").asInt()).isEqualTo(1);
	}

	@Test
	void aCustomerWithNoOrdersGetsAnEmptyPage() throws Exception {
		Session mine = loggedInCustomer("94771111111", uniqueEmail());

		Reply reply = asCustomer(mine, LIST);

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply).get("items")).isEmpty();
		assertThat(body(reply).get("totalItems").asInt()).isZero();
	}

	@Test
	void aBadPageOrSizeIsRefused() throws Exception {
		Session mine = loggedInCustomer("94771111111", uniqueEmail());

		for (String query : List.of("?size=0", "?size=101", "?page=-1", "?size=abc")) {
			Reply reply = asCustomer(mine, LIST + query);
			assertThat(reply.status()).as(query).isEqualTo(400);
			assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
		}
		assertThat(asCustomer(mine, LIST + "?size=100").status()).isEqualTo(200);
	}

	// --- one order -----------------------------------------------------------------------------------------------

	@Test
	void myOrderIsShownInFullAndLooksTheSameAsWhenItWasPlaced() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		Reply placed = placeAs(mine, orderBody(uniqueEmail(), List.of(line(serum, 2))));
		String orderNo = orderNoOf(placed);

		Reply reply = asCustomer(mine, LIST + "/" + orderNo);

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply)).isEqualTo(body(placed));
		assertThat(body(reply).get("customerPhone").asString()).isEqualTo("94771111111");
		assertThat(asCustomer(mine, LIST + "/" + orderNo.toLowerCase()).status()).isEqualTo(200);
	}

	@Test
	void someoneElsesOrderAnAnotherGuestsOrderAndAnUnknownOrderAreAllJustNotFound() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		Session someoneElse = loggedInCustomer("94772222222", uniqueEmail());
		String theirs = placeFor(someoneElse, serum);
		String aGuestsOrder = orderNoOf(place(orderBody(uniqueEmail(), List.of(line(serum, 1)))));

		List<Reply> misses = List.of(asCustomer(mine, LIST + "/" + theirs), asCustomer(mine, LIST + "/" + aGuestsOrder),
				asCustomer(mine, LIST + "/ORD-999999"), asCustomer(mine, LIST + "/not-a-reference"));

		for (Reply miss : misses) {
			assertThat(miss.status()).isEqualTo(404);
			assertThat(miss.body()).isEqualTo(misses.get(0).body());
		}
		assertThat(body(misses.get(0)).get("code").asString()).isEqualTo("NOT_FOUND");
	}

	// --- no query per order --------------------------------------------------------------------------------------

	@Test
	void theHistoryAndAnOrderRunTheSameNumberOfQueriesHoweverLongTheyAre() throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1000.00");
		long soap = product("Zz Test Soap", "500.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		placeFor(mine, serum);

		statistics.clear();
		Reply one = asCustomer(mine, LIST);
		long listOfOne = statistics.getPrepareStatementCount();
		for (int i = 0; i < 4; i++) {
			placeFor(mine, serum);
		}
		statistics.clear();
		Reply five = asCustomer(mine, LIST);
		long listOfFive = statistics.getPrepareStatementCount();

		// Guard against passing for nothing: both requests worked and really did talk to the database.
		assertThat(one.status()).isEqualTo(200);
		assertThat(body(five).get("items")).hasSize(5);
		assertThat(listOfOne).isPositive();
		// Four: the account (is it still switched on?), the customer record, the page of orders, and the lines of all
		// its orders together.
		assertThat(listOfFive).isEqualTo(listOfOne).isLessThanOrEqualTo(4);

		String oneLine = placeFor(mine, serum);
		String threeLines = orderNoOf(placeAs(mine,
				orderBody(uniqueEmail(), List.of(line(serum, 1), line(cream, 1), line(soap, 1)))));
		statistics.clear();
		Reply detailOne = asCustomer(mine, LIST + "/" + oneLine);
		long detailOfOneLine = statistics.getPrepareStatementCount();
		statistics.clear();
		Reply detailThree = asCustomer(mine, LIST + "/" + threeLines);
		long detailOfThreeLines = statistics.getPrepareStatementCount();

		assertThat(detailOne.status()).isEqualTo(200);
		assertThat(body(detailThree).get("items")).hasSize(3);
		assertThat(detailOfOneLine).isPositive();
		assertThat(detailOfThreeLines).isEqualTo(detailOfOneLine).isLessThanOrEqualTo(3);
	}

}
