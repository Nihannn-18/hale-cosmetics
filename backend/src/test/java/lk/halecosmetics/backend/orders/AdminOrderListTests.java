package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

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

// GET /api/v1/admin/orders : the owner's list. Filters by status, by a search text (order number, name or phone) and by
// date (in Colombo time, both days included), newest first, paged.
class AdminOrderListTests extends AdminOrderTestBase {

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private JsonNode list(String query) throws Exception {
		Reply reply = ownerGet(ADMIN_ORDERS + query);
		assertThat(reply.status()).as(query).isEqualTo(200);
		return body(reply);
	}

	// A name nobody else uses, so a search finds only what the test made even if other orders exist.
	private static String uniqueName(String prefix) {
		return prefix + " " + UUID.randomUUID().toString().substring(0, 8);
	}

	// --- the rows ---------------------------------------------------------------------------------------------------

	@Test
	void eachRowHasWhatTheListShows() throws Exception {
		String name = uniqueName("Rowtest");
		long id = insertOrder(name, "94771234567", OrderStatus.CONFIRMED, FulfilmentType.DELIVERY, Instant.now());

		JsonNode row = list("?q=" + name.replace(" ", "%20")).get("items").get(0);

		assertThat(row.get("id").asLong()).isEqualTo(id);
		assertThat(row.get("orderNo").asString()).isEqualTo(orderNoInDatabase(id));
		assertThat(row.get("status").asString()).isEqualTo("CONFIRMED");
		assertThat(row.get("fulfilmentType").asString()).isEqualTo("DELIVERY");
		assertThat(row.get("paymentPreference").asString()).isEqualTo("CASH");
		assertThat(row.get("customerName").asString()).isEqualTo(name);
		assertThat(row.get("customerPhone").asString()).isEqualTo("94771234567");
		assertThat(row.get("total").asString()).isEqualTo("100.00");
		assertThat(Instant.parse(row.get("createdAt").asString()))
				.isBetween(Instant.now().minusSeconds(60), Instant.now().plusSeconds(60));
		List<String> keys = new ArrayList<>();
		row.propertyNames().forEach(keys::add);
		assertThat(keys).containsExactlyInAnyOrder("id", "orderNo", "status", "fulfilmentType", "paymentPreference",
				"customerName", "customerPhone", "total", "createdAt", "nextStatuses");
	}

	// The list's quick buttons are built from this, so the rules stay in OrderStatus and the page never repeats them.
	@Test
	void eachRowSaysWhichMovesAreAllowedFromHere() throws Exception {
		String name = uniqueName("Nexttest");
		insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION, Instant.now());
		insertOrder(name, "94771234567", OrderStatus.CONFIRMED, FulfilmentType.COLLECTION, Instant.now().minusSeconds(10));
		insertOrder(name, "94771234567", OrderStatus.CONFIRMED, FulfilmentType.DELIVERY, Instant.now().minusSeconds(20));
		insertOrder(name, "94771234567", OrderStatus.READY, FulfilmentType.COLLECTION, Instant.now().minusSeconds(30));
		insertOrder(name, "94771234567", OrderStatus.COMPLETED, FulfilmentType.COLLECTION, Instant.now().minusSeconds(40));

		JsonNode rows = list("?q=" + name.replace(" ", "%20")).get("items");

		assertThat(next(rows.get(0))).containsExactly("CONFIRMED", "CANCELLED");
		assertThat(next(rows.get(1))).containsExactly("READY", "CANCELLED");
		assertThat(next(rows.get(2))).containsExactly("DISPATCHED", "CANCELLED");
		assertThat(next(rows.get(3))).containsExactly("COMPLETED");
		assertThat(next(rows.get(4))).isEmpty();
	}

	private static List<String> next(JsonNode row) {
		List<String> moves = new ArrayList<>();
		row.get("nextStatuses").forEach(move -> moves.add(move.asString()));
		return moves;
	}

	@Test
	void theListIsNewestFirstAndPaged() throws Exception {
		String name = uniqueName("Pagetest");
		Instant now = Instant.now();
		long oldest = insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION, now.minusSeconds(300));
		long middle = insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION, now.minusSeconds(200));
		long newest = insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION, now.minusSeconds(100));
		String q = "q=" + name.replace(" ", "%20");

		JsonNode all = list("?" + q);
		JsonNode first = list("?" + q + "&page=0&size=2");
		JsonNode second = list("?" + q + "&page=1&size=2");

		assertThat(orderNos(all)).containsExactly(orderNoInDatabase(newest), orderNoInDatabase(middle),
				orderNoInDatabase(oldest));
		assertThat(all.get("totalItems").asInt()).isEqualTo(3);
		assertThat(all.get("size").asInt()).isEqualTo(20);
		assertThat(orderNos(first)).containsExactly(orderNoInDatabase(newest), orderNoInDatabase(middle));
		assertThat(first.get("totalPages").asInt()).isEqualTo(2);
		assertThat(orderNos(second)).containsExactly(orderNoInDatabase(oldest));
		assertThat(second.get("page").asInt()).isEqualTo(1);
	}

	@Test
	void aBadPageOrSizeIsRefused() throws Exception {
		for (String query : List.of("?size=0", "?size=101", "?page=-1", "?size=abc")) {
			Reply reply = ownerGet(ADMIN_ORDERS + query);
			assertThat(reply.status()).as(query).isEqualTo(400);
			assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
		}
		assertThat(ownerGet(ADMIN_ORDERS + "?size=100").status()).isEqualTo(200);
	}

	// --- status ----------------------------------------------------------------------------------------------------

	@Test
	void theStatusFilterReturnsOnlyThatStatus() throws Exception {
		String name = uniqueName("Statustest");
		long confirmed = insertOrder(name, "94771234567", OrderStatus.CONFIRMED, FulfilmentType.COLLECTION, Instant.now());
		insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION, Instant.now());
		insertOrder(name, "94771234567", OrderStatus.CANCELLED, FulfilmentType.COLLECTION, Instant.now());
		String q = "&q=" + name.replace(" ", "%20");

		assertThat(orderNos(list("?status=CONFIRMED" + q))).containsExactly(orderNoInDatabase(confirmed));
		assertThat(list("?status=PLACED" + q).get("totalItems").asInt()).isEqualTo(1);
		assertThat(list("?" + q.substring(1)).get("totalItems").asInt()).isEqualTo(3);
		assertThat(list("?status=COMPLETED" + q).get("items")).isEmpty();
	}

	@Test
	void aStatusThatDoesNotExistIsRefused() throws Exception {
		Reply reply = ownerGet(ADMIN_ORDERS + "?status=SHIPPED");

		assertThat(reply.status()).isEqualTo(400);
		assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
	}

	// --- search ----------------------------------------------------------------------------------------------------

	@Test
	void theSearchFindsAnOrderNumberInPartAndInAnyCase() throws Exception {
		long id = insertOrder("ORD-ZQ" + (System.nanoTime() % 100000), "Searchtest Name", "94771234567",
				OrderStatus.PLACED, FulfilmentType.COLLECTION, Instant.now());
		String orderNo = orderNoInDatabase(id);

		assertThat(orderNos(list("?q=" + orderNo))).containsExactly(orderNo);
		assertThat(orderNos(list("?q=" + orderNo.toLowerCase()))).containsExactly(orderNo);
		assertThat(orderNos(list("?q=" + orderNo.substring(4)))).containsExactly(orderNo);
	}

	@Test
	void theSearchFindsANameInPartAndInAnyCase() throws Exception {
		String token = UUID.randomUUID().toString().substring(0, 8);
		long id = insertOrder("Wijesinghe-" + token, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION,
				Instant.now());

		assertThat(orderNos(list("?q=wijesinghe-" + token))).containsExactly(orderNoInDatabase(id));
		assertThat(orderNos(list("?q=JESINGHE-" + token.toUpperCase()))).containsExactly(orderNoInDatabase(id));
		assertThat(list("?q=Wijesinghe-nobody" + token).get("items")).isEmpty();
	}

	@Test
	void theSearchFindsAPhoneTypedAnyWay() throws Exception {
		String phone = "947" + String.format("%08d", Math.abs(System.nanoTime()) % 100_000_000);
		long id = insertOrder(uniqueName("Phonetest"), phone, OrderStatus.PLACED, FulfilmentType.COLLECTION,
				Instant.now());
		String local = "0" + phone.substring(2);
		String spaced = local.substring(0, 3) + " " + local.substring(3, 6) + " " + local.substring(6);

		for (String typed : List.of(phone, local, spaced, "+" + phone, local.substring(1), local.substring(0, 9))) {
			assertThat(orderNos(list("?q=" + java.net.URLEncoder.encode(typed, java.nio.charset.StandardCharsets.UTF_8))))
					.as("phone typed as '%s'", typed).contains(orderNoInDatabase(id));
		}
	}

	@Test
	void fewerThanThreeDigitsAreNotSearchedAsAPhoneButThreeAre() throws Exception {
		// The reference and the name have no digits, so only the phone (94755512345) could match.
		long id = insertOrder("ORD-ABCDEFGH", "Plain Nodigits", "94755512345", OrderStatus.PLACED,
				FulfilmentType.COLLECTION, Instant.now());

		assertThat(orderNos(list("?q=55"))).doesNotContain(orderNoInDatabase(id));
		assertThat(orderNos(list("?q=555"))).contains(orderNoInDatabase(id));
	}

	@Test
	void textWithLettersIsNeverSearchedAsAPhone() throws Exception {
		long id = insertOrder("ORD-ABCDEFGH", "Plain Nodigits", "94755512345", OrderStatus.PLACED,
				FulfilmentType.COLLECTION, Instant.now());

		assertThat(orderNos(list("?q=xyz-755512"))).doesNotContain(orderNoInDatabase(id));
		assertThat(orderNos(list("?q=755512"))).contains(orderNoInDatabase(id));
	}

	@Test
	void aPercentOrUnderscoreInTheSearchMatchesOnlyItself() throws Exception {
		insertOrder(uniqueName("Wildcardtest"), "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION,
				Instant.now());

		assertThat(list("?q=%25").get("items")).isEmpty();
		assertThat(list("?q=_").get("items")).isEmpty();
	}

	@Test
	void aBlankSearchIsIgnored() throws Exception {
		String name = uniqueName("Blanktest");
		insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION, Instant.now());

		assertThat(list("?q=").get("totalItems").asInt()).isGreaterThanOrEqualTo(1);
		assertThat(list("?q=%20%20").get("totalItems").asInt()).isGreaterThanOrEqualTo(1);
	}

	// --- dates -----------------------------------------------------------------------------------------------------

	@Test
	void theDatesAreColomboDaysAndBothEndsAreIncluded() throws Exception {
		// 2026-03-10 23:59:59 in Colombo (UTC+05:30) is 18:29:59 UTC; one second later it is the 11th.
		String name = uniqueName("Datetest");
		long lastSecondOfTheTenth = insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION,
				Instant.parse("2026-03-10T18:29:59Z"));
		long firstSecondOfTheEleventh = insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION,
				Instant.parse("2026-03-10T18:30:00Z"));
		long lastSecondOfTheEleventh = insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION,
				Instant.parse("2026-03-11T18:29:59Z"));
		long firstSecondOfTheTwelfth = insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION,
				Instant.parse("2026-03-11T18:30:00Z"));
		String q = "&q=" + name.replace(" ", "%20");

		assertThat(orderNos(list("?from=2026-03-11&to=2026-03-11" + q)))
				.containsExactlyInAnyOrder(orderNoInDatabase(firstSecondOfTheEleventh), orderNoInDatabase(lastSecondOfTheEleventh));
		assertThat(orderNos(list("?to=2026-03-10" + q))).containsExactly(orderNoInDatabase(lastSecondOfTheTenth));
		assertThat(orderNos(list("?from=2026-03-12" + q))).containsExactly(orderNoInDatabase(firstSecondOfTheTwelfth));
		assertThat(list("?from=2026-03-10&to=2026-03-12" + q).get("totalItems").asInt()).isEqualTo(4);
	}

	@Test
	void aBadDateOrADateRangeTheWrongWayRoundIsRefused() throws Exception {
		for (String query : List.of("?from=abc", "?to=2026-13-01", "?from=2026-02-30", "?from=11/03/2026",
				"?from=2026-03-12&to=2026-03-10")) {
			Reply reply = ownerGet(ADMIN_ORDERS + query);
			assertThat(reply.status()).as(query).isEqualTo(400);
			assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
		}
	}

	@Test
	void filtersWorkTogether() throws Exception {
		String name = uniqueName("Combotest");
		long wanted = insertOrder(name, "94771234567", OrderStatus.CONFIRMED, FulfilmentType.COLLECTION,
				Instant.parse("2026-04-05T04:00:00Z"));
		insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION, Instant.parse("2026-04-05T04:00:00Z"));
		insertOrder(name, "94771234567", OrderStatus.CONFIRMED, FulfilmentType.COLLECTION, Instant.parse("2026-05-05T04:00:00Z"));
		insertOrder(uniqueName("Other"), "94771234567", OrderStatus.CONFIRMED, FulfilmentType.COLLECTION,
				Instant.parse("2026-04-05T04:00:00Z"));

		JsonNode found = list("?status=CONFIRMED&from=2026-04-01&to=2026-04-30&q=" + name.replace(" ", "%20"));

		assertThat(orderNos(found)).containsExactly(orderNoInDatabase(wanted));
	}

	// --- who may ask -----------------------------------------------------------------------------------------------

	@Test
	void onlyTheOwnerMayReadTheList() throws Exception {
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		assertThat(http.get(ADMIN_ORDERS).status()).isEqualTo(401);
		assertThat(http.get(ADMIN_ORDERS, customer.headers()).status()).isEqualTo(403);
		assertThat(http.get(ADMIN_ORDERS + "/1").status()).isEqualTo(401);
		assertThat(http.get(ADMIN_ORDERS + "/1", customer.headers()).status()).isEqualTo(403);
	}

	// --- no query per order ----------------------------------------------------------------------------------------

	@Test
	void aPageRunsTheSameNumberOfQueriesWhateverTheNumberOfOrders() throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		String name = uniqueName("Counttest");
		String q = "?size=2&q=" + name.replace(" ", "%20");
		for (int i = 0; i < 3; i++) {
			insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION, Instant.now());
		}

		statistics.clear();
		Reply three = ownerGet(ADMIN_ORDERS + q);
		long queriesForThree = statistics.getPrepareStatementCount();
		for (int i = 0; i < 27; i++) {
			insertOrder(name, "94771234567", OrderStatus.PLACED, FulfilmentType.COLLECTION, Instant.now());
		}
		statistics.clear();
		Reply thirty = ownerGet(ADMIN_ORDERS + q);
		long queriesForThirty = statistics.getPrepareStatementCount();

		// Guard against passing for nothing: both requests worked, returned a full page and really ran queries.
		assertThat(three.status()).isEqualTo(200);
		assertThat(body(three).get("items")).hasSize(2);
		assertThat(body(thirty).get("totalItems").asInt()).isEqualTo(30);
		assertThat(queriesForThree).isPositive();
		assertThat(queriesForThirty).isEqualTo(queriesForThree).isLessThanOrEqualTo(2);
	}

}
