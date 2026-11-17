package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import jakarta.persistence.EntityManagerFactory;
import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions.Session;
import tools.jackson.databind.JsonNode;

// Each row of GET /api/v1/me/orders says what is in the order ("Alpha Arbutin Serum ×2, SPF Cream"), because the
// account page shows it under the reference. The names are the ones copied when the order was placed (rule R7). The
// quantity is shown only above one, at most three names are listed, and the rest are counted.
class OrderHistorySummaryTests extends OrderLookupTestBase {

	private static final String LIST = "/api/v1/me/orders";
	private static final String TIMES = "×";

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	// The itemsSummary of every row, newest first, after checking each row has one.
	private List<String> summaries(Session session) throws Exception {
		List<String> summaries = new ArrayList<>();
		for (JsonNode row : body(asCustomer(session, LIST)).get("items")) {
			assertThat(row.has("itemsSummary")).as("the row has an itemsSummary").isTrue();
			summaries.add(row.get("itemsSummary").asString());
		}
		return summaries;
	}

	private String summaryOfTheOnlyOrder(Session session, List<Map<String, Object>> lines) throws Exception {
		orderNoOf(placeAs(session, orderBody(uniqueEmail(), lines)));
		List<String> summaries = summaries(session);
		assertThat(summaries).hasSize(1);
		return summaries.get(0);
	}

	// --- what a row says -----------------------------------------------------------------------------------------------

	@Test
	void aRowNamesTheItemsAndShowsAQuantityOnlyWhenItIsMoreThanOne() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());

		String summary = summaryOfTheOnlyOrder(mine, List.of(line(serum, 2), line(cream, 1)));

		assertThat(summary).isEqualTo("Zz Test Serum " + TIMES + "2, Zz Test Cream");
	}

	@Test
	void anOrderOfOneItemIsJustItsNameWithNoQuantity() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());

		assertThat(summaryOfTheOnlyOrder(mine, List.of(line(serum, 1)))).isEqualTo("Zz Test Serum");
	}

	@Test
	void aQuantityOfTwentyIsShownInFull() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());

		assertThat(summaryOfTheOnlyOrder(mine, List.of(line(serum, 20)))).isEqualTo("Zz Test Serum " + TIMES + "20");
	}

	@Test
	void threeItemsAreAllNamedInTheOrderTheyWereOrdered() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1000.00");
		long soap = product("Zz Test Soap", "500.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());

		String summary = summaryOfTheOnlyOrder(mine, List.of(line(serum, 1), line(cream, 3), line(soap, 1)));

		assertThat(summary).isEqualTo("Zz Test Serum, Zz Test Cream " + TIMES + "3, Zz Test Soap");
	}

	@Test
	void fourItemsNameThreeAndCountTheRest() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1000.00");
		long soap = product("Zz Test Soap", "500.00");
		long oil = product("Zz Test Oil", "800.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());

		String summary = summaryOfTheOnlyOrder(mine,
				List.of(line(serum, 2), line(cream, 1), line(soap, 1), line(oil, 5)));

		assertThat(summary).isEqualTo("Zz Test Serum " + TIMES + "2, Zz Test Cream, Zz Test Soap and 1 more");
	}

	@Test
	void fiveItemsNameThreeAndCountTwoMore() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1000.00");
		long soap = product("Zz Test Soap", "500.00");
		long oil = product("Zz Test Oil", "800.00");
		long mask = product("Zz Test Mask", "900.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());

		String summary = summaryOfTheOnlyOrder(mine,
				List.of(line(serum, 1), line(cream, 1), line(soap, 1), line(oil, 1), line(mask, 1)));

		assertThat(summary).isEqualTo("Zz Test Serum, Zz Test Cream, Zz Test Soap and 2 more");
	}

	@Test
	void eachRowShowsTheItemsOfItsOwnOrder() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		orderNoOf(placeAs(mine, orderBody(uniqueEmail(), List.of(line(serum, 1)))));
		orderNoOf(placeAs(mine, orderBody(uniqueEmail(), List.of(line(cream, 2)))));

		assertThat(summaries(mine)).containsExactly("Zz Test Cream " + TIMES + "2", "Zz Test Serum");
	}

	@Test
	void theNamesAreTheOnesCopiedWhenTheOrderWasPlaced() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		orderNoOf(placeAs(mine, orderBody(uniqueEmail(), List.of(line(serum, 1)))));

		jdbc.update("UPDATE products SET name = 'Zz Test Renamed', price = 1.00 WHERE id = ?", serum);

		assertThat(summaries(mine)).containsExactly("Zz Test Serum");
	}

	// --- no query per order --------------------------------------------------------------------------------------------

	@Test
	void aFullPageOfOrdersRunsTheSameNumberOfQueriesAsOneOrder() throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1000.00");
		String email = uniqueEmail();
		Session mine = loggedInCustomer("94771111111", email);
		long customerId = jdbc.queryForObject("SELECT id FROM customers WHERE email = ?", Long.class, email);
		orderNoOf(placeAs(mine, orderBody(uniqueEmail(), List.of(line(serum, 1), line(cream, 1)))));

		statistics.clear();
		Reply one = asCustomer(mine, LIST + "?size=100");
		long queriesForOne = statistics.getPrepareStatementCount();

		// 98 more orders with two lines each, written straight into the database: 99 in all, one short of a full page of
		// 100 (a full page costs one more query, to count the rest, which is not what this test is about).
		for (int i = 0; i < 98; i++) {
			long orderId = jdbc.queryForObject("""
					INSERT INTO orders (order_no, customer_id, fulfilment_type, payment_preference, status, subtotal,
					  delivery_fee, total)
					VALUES (?, ?, 'COLLECTION', 'CASH', 'PLACED', 3000.00, 0.00, 3000.00) RETURNING id""", Long.class,
					"ORD-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(), customerId);
			jdbc.update("""
					INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
					VALUES (?, ?, 'Zz Test Serum', 2000.00, 1, 2000.00), (?, ?, 'Zz Test Cream', 1000.00, 1, 1000.00)""",
					orderId, serum, orderId, cream);
		}
		statistics.clear();
		Reply full = asCustomer(mine, LIST + "?size=100");
		long queriesForFullPage = statistics.getPrepareStatementCount();

		// Guard against passing for nothing: both requests worked, every row has its summary, and queries really ran.
		assertThat(one.status()).isEqualTo(200);
		assertThat(body(full).get("items")).hasSize(99);
		for (JsonNode row : body(full).get("items")) {
			assertThat(row.has("itemsSummary")).as("the row has an itemsSummary").isTrue();
			assertThat(row.get("itemsSummary").asString()).isEqualTo("Zz Test Serum, Zz Test Cream");
		}
		assertThat(queriesForOne).isPositive();
		assertThat(queriesForFullPage).isEqualTo(queriesForOne);
	}

}
