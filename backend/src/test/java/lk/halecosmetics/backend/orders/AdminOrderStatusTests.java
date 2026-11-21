package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp;
import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// PATCH /api/v1/admin/orders/{id}/status : the owner moves an order along its lifecycle. PLACED, then CONFIRMED, then
// READY (collection) or DISPATCHED (delivery), then COMPLETED. CANCELLED only from PLACED or CONFIRMED. Anything else is
// 409 INVALID_STATUS_TRANSITION and changes nothing.
class AdminOrderStatusTests extends AdminOrderTestBase {

	private static final String CODE = "INVALID_STATUS_TRANSITION";

	// What the lifecycle allows. Every pair that is not listed here must be refused.
	private static boolean allowed(OrderStatus from, OrderStatus to, FulfilmentType fulfilment) {
		return switch (from) {
			case PLACED -> to == OrderStatus.CONFIRMED || to == OrderStatus.CANCELLED;
			case CONFIRMED -> to == OrderStatus.CANCELLED
					|| to == (fulfilment == FulfilmentType.DELIVERY ? OrderStatus.DISPATCHED : OrderStatus.READY);
			case READY, DISPATCHED -> to == OrderStatus.COMPLETED;
			case COMPLETED, CANCELLED -> false;
		};
	}

	// --- the lifecycle, every pair ---------------------------------------------------------------------------------

	@Test
	void everyPairOfStatusesIsAllowedOrRefusedExactlyAsTheLifecycleSays() throws Exception {
		for (FulfilmentType fulfilment : FulfilmentType.values()) {
			for (OrderStatus from : OrderStatus.values()) {
				for (OrderStatus to : OrderStatus.values()) {
					long id = insertOrder(from, fulfilment);

					Reply reply = moveTo(id, to.name());

					String what = fulfilment + " order, " + from + " to " + to;
					if (allowed(from, to, fulfilment)) {
						assertThat(reply.status()).as(what).isEqualTo(200);
						assertThat(body(reply).get("status").asString()).as(what).isEqualTo(to.name());
						assertThat(statusInDatabase(id)).as(what).isEqualTo(to.name());
					}
					else {
						assertThat(reply.status()).as(what).isEqualTo(409);
						assertThat(body(reply).get("code").asString()).as(what).isEqualTo(CODE);
						assertThat(statusInDatabase(id)).as(what + " must change nothing").isEqualTo(from.name());
					}
				}
			}
		}
	}

	@Test
	void aRefusedMoveSaysWhatWasTriedInTheOwnersWords() throws Exception {
		long delivery = insertOrder(OrderStatus.CONFIRMED, FulfilmentType.DELIVERY);
		long completed = insertOrder(OrderStatus.COMPLETED, FulfilmentType.COLLECTION);
		long confirmed = insertOrder(OrderStatus.CONFIRMED, FulfilmentType.COLLECTION);

		JsonNode wrongWord = body(moveTo(delivery, "READY"));
		JsonNode finished = body(moveTo(completed, "CANCELLED"));
		JsonNode same = body(moveTo(confirmed, "CONFIRMED"));

		assertThat(wrongWord.get("message").asString())
				.isEqualTo("A delivery order that is Confirmed cannot be moved to Ready.");
		assertThat(finished.get("message").asString())
				.isEqualTo("A collection order that is Completed cannot be moved to Cancelled.");
		assertThat(same.get("message").asString()).isEqualTo("The order is already Confirmed.");
		assertThat(wrongWord.get("fieldErrors")).isEmpty();
	}

	@Test
	void aMoveReturnsTheWholeOrderWithTheNewNextSteps() throws Exception {
		long id = insertOrder(OrderStatus.PLACED, FulfilmentType.DELIVERY);

		JsonNode confirmed = body(moveTo(id, "CONFIRMED"));

		assertThat(confirmed.get("id").asLong()).isEqualTo(id);
		assertThat(confirmed.get("status").asString()).isEqualTo("CONFIRMED");
		assertThat(confirmed.get("customer").get("fullName").asString()).isEqualTo("Nimali Perera");
		assertThat(strings(confirmed.get("nextStatuses"))).containsExactly("DISPATCHED", "CANCELLED");
	}

	// --- the date of each step -------------------------------------------------------------------------------------

	@Test
	void everyMoveRecordsItsDateAndKeepsTheEarlierOnes() throws Exception {
		long id = insertOrder(OrderStatus.PLACED, FulfilmentType.DELIVERY);
		Instant before = Instant.now().minusSeconds(5);

		for (String next : List.of("CONFIRMED", "DISPATCHED", "COMPLETED")) {
			assertThat(moveTo(id, next).status()).isEqualTo(200);
		}

		Map<String, Object> row = jdbc.queryForMap("SELECT * FROM orders WHERE id = ?", id);
		Instant confirmed = stamp(row, "confirmed_at");
		Instant dispatched = stamp(row, "dispatched_at");
		Instant completed = stamp(row, "completed_at");
		assertThat(confirmed).isAfter(before);
		assertThat(dispatched).isAfterOrEqualTo(confirmed);
		assertThat(completed).isAfterOrEqualTo(dispatched);
		assertThat(row.get("ready_at")).as("a delivery order is never Ready").isNull();
		assertThat(row.get("cancelled_at")).isNull();
		JsonNode steps = body(ownerGet(ADMIN_ORDERS + "/" + id)).get("steps");
		assertThat(stepAt(steps, "CONFIRMED")).isNotNull();
		assertThat(stepAt(steps, "DISPATCHED")).isNotNull();
		assertThat(stepAt(steps, "COMPLETED")).isNotNull();
		assertThat(stepAt(steps, "READY")).isNull();
		assertThat(stepAt(steps, "CANCELLED")).isNull();
	}

	@Test
	void aCollectionOrderGetsAReadyDateAndACancelledOneItsOwn() throws Exception {
		long collected = insertOrder(OrderStatus.PLACED, FulfilmentType.COLLECTION);
		long cancelled = insertOrder(OrderStatus.PLACED, FulfilmentType.COLLECTION);

		moveTo(collected, "CONFIRMED");
		moveTo(collected, "READY");
		moveTo(cancelled, "CANCELLED");

		Map<String, Object> readyRow = jdbc.queryForMap("SELECT * FROM orders WHERE id = ?", collected);
		assertThat(readyRow.get("ready_at")).isNotNull();
		assertThat(readyRow.get("dispatched_at")).isNull();
		Map<String, Object> cancelledRow = jdbc.queryForMap("SELECT * FROM orders WHERE id = ?", cancelled);
		assertThat(cancelledRow.get("cancelled_at")).isNotNull();
		assertThat(cancelledRow.get("confirmed_at")).isNull();
	}

	@Test
	void aRefusedMoveRecordsNoDate() throws Exception {
		long id = insertOrder(OrderStatus.COMPLETED, FulfilmentType.COLLECTION);

		moveTo(id, "CANCELLED");

		assertThat(jdbc.queryForObject("SELECT cancelled_at FROM orders WHERE id = ?", Object.class, id)).isNull();
	}

	private static Instant stamp(Map<String, Object> row, String column) {
		return ((java.sql.Timestamp) row.get(column)).toInstant();
	}

	private static String stepAt(JsonNode steps, String status) {
		for (JsonNode step : steps) {
			if (step.get("status").asString().equals(status)) {
				return step.get("at").isNull() ? null : step.get("at").asString();
			}
		}
		throw new AssertionError("no step " + status);
	}

	private static List<String> strings(JsonNode array) {
		List<String> values = new ArrayList<>();
		array.forEach(value -> values.add(value.asString()));
		return values;
	}

	// --- two owners at once ----------------------------------------------------------------------------------------

	@Test
	void whenSeveralRequestsConfirmTheSameOrderAtOnceExactlyOneSucceeds() throws Exception {
		int threads = 6;
		ExecutorService pool = Executors.newFixedThreadPool(threads);
		try {
			for (int round = 0; round < 5; round++) {
				long id = insertOrder(OrderStatus.PLACED, FulfilmentType.COLLECTION);
				CountDownLatch ready = new CountDownLatch(threads);
				CountDownLatch go = new CountDownLatch(1);
				List<Future<Integer>> replies = new ArrayList<>();
				for (int i = 0; i < threads; i++) {
					Callable<Integer> request = () -> {
						ready.countDown();
						go.await();
						return moveTo(id, "CONFIRMED").status();
					};
					replies.add(pool.submit(request));
				}
				ready.await();
				go.countDown();
				List<Integer> statuses = new ArrayList<>();
				for (Future<Integer> reply : replies) {
					statuses.add(reply.get(60, TimeUnit.SECONDS));
				}

				assertThat(statuses.stream().filter(status -> status == 200).count()).as("round %d: %s", round, statuses)
						.isEqualTo(1);
				assertThat(statuses.stream().filter(status -> status == 409).count()).as("round %d: %s", round, statuses)
						.isEqualTo(threads - 1);
			}
		}
		finally {
			pool.shutdownNow();
		}
	}

	// --- what is checked on the way in -----------------------------------------------------------------------------

	@Test
	void aStatusThatDoesNotExistOrIsMissingIsRefusedWith400() throws Exception {
		long id = insertOrder(OrderStatus.PLACED, FulfilmentType.COLLECTION);
		String path = ADMIN_ORDERS + "/" + id + "/status";

		Reply unknown = ownerPatch(path, Map.of("status", "SHIPPED"));
		Reply empty = ownerPatch(path, Map.of());
		Reply notJson = http.patch(path, "not json", owner.headers());

		assertThat(unknown.status()).isEqualTo(400);
		assertThat(body(unknown).get("code").asString()).isEqualTo("VALIDATION_FAILED");
		assertThat(empty.status()).isEqualTo(400);
		assertThat(fieldNames(body(empty))).contains("status");
		assertThat(notJson.status()).isEqualTo(400);
		assertThat(statusInDatabase(id)).isEqualTo("PLACED");
	}

	@Test
	void anOrderThatDoesNotExistIs404() throws Exception {
		Reply reply = moveTo(999_999_999L, "CONFIRMED");

		assertThat(reply.status()).isEqualTo(404);
		assertThat(body(reply).get("code").asString()).isEqualTo("NOT_FOUND");
	}

	@Test
	void anIdThatIsNotANumberIs400() throws Exception {
		assertThat(ownerPatch(ADMIN_ORDERS + "/abc/status", Map.of("status", "CONFIRMED")).status()).isEqualTo(400);
	}

	// --- who may do it ---------------------------------------------------------------------------------------------

	@Test
	void onlyTheOwnerMayMoveAnOrder() throws Exception {
		long id = insertOrder(OrderStatus.PLACED, FulfilmentType.COLLECTION);
		String path = ADMIN_ORDERS + "/" + id + "/status";
		String body = json.writeValueAsString(Map.of("status", "CONFIRMED"));
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		String csrf = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");
		Reply loggedOut = http.patch(path, body, "Cookie", TestHttp.cookieHeader(csrf, null), "X-XSRF-TOKEN", csrf);
		Reply asCustomer = http.patch(path, body, customer.headers());

		assertThat(loggedOut.status()).isEqualTo(401);
		assertThat(asCustomer.status()).isEqualTo(403);
		assertThat(statusInDatabase(id)).isEqualTo("PLACED");
	}

	@Test
	void theCustomerSeesTheNewStatusThroughTheirLookup() throws Exception {
		long id = insertOrder("ORD-LOOKUP01", "Nimali Perera", "94771234567", OrderStatus.PLACED,
				FulfilmentType.COLLECTION, Instant.now());

		moveTo(id, "CONFIRMED");

		JsonNode looked = body(lookup("ORD-LOOKUP01", "0771234567"));
		assertThat(looked.get("status").asString()).isEqualTo("CONFIRMED");
	}

}
