package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions.Session;
import tools.jackson.databind.JsonNode;

// The customer's views of an order (the answer to placing it, the guest lookup and "my order") carry the date of every
// step, in the same shape as the owner's detail, so the Track page can draw its stepper with a date under each step.
// The owner's detail has the same steps, so the two can never disagree.
class OrderStepsTests extends AdminOrderTestBase {

	private static final List<String> LIFECYCLE = List.of("PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED",
			"CANCELLED");

	// The steps of an answer, after checking it has any: a missing field fails here with its own message.
	private static JsonNode stepsOf(JsonNode order) {
		assertThat(order.has("steps")).as("the order has steps").isTrue();
		return order.get("steps");
	}

	private static List<String> statusesOf(JsonNode steps) {
		List<String> names = new ArrayList<>();
		steps.forEach(step -> names.add(step.get("status").asString()));
		return names;
	}

	private static void assertNotReached(JsonNode steps, int from, int to) {
		for (int i = from; i < to; i++) {
			assertThat(steps.get(i).get("at").isNull()).as("step %d is not reached yet", i).isTrue();
		}
	}

	// --- the answer to placing an order --------------------------------------------------------------------------------

	@Test
	void aNewOrderComesBackWithAllSixStepsAndOnlyPlacedReached() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		JsonNode order = body(place(orderBody(uniqueEmail(), List.of(line(serum, 1)))));

		JsonNode steps = stepsOf(order);
		assertThat(statusesOf(steps)).containsExactlyElementsOf(LIFECYCLE);
		assertThat(steps.get(0).get("at").asString()).isEqualTo(order.get("createdAt").asString());
		assertNotReached(steps, 1, 6);
	}

	// --- the guest lookup ----------------------------------------------------------------------------------------------

	@Test
	void theGuestLookupShowsTheDateOfEachStepReachedSoFar() throws Exception {
		long id = insertOrder(OrderStatus.READY, FulfilmentType.COLLECTION);
		jdbc.update("""
				UPDATE orders SET created_at = '2026-03-10T04:00:00Z', confirmed_at = '2026-03-11T04:00:00Z',
				  ready_at = '2026-03-12T04:00:00Z' WHERE id = ?""", id);

		Reply reply = lookup(orderNoInDatabase(id), "0771234567");

		assertThat(reply.status()).isEqualTo(200);
		JsonNode steps = stepsOf(body(reply));
		assertThat(statusesOf(steps)).containsExactlyElementsOf(LIFECYCLE);
		assertThat(steps.get(0).get("at").asString()).isEqualTo("2026-03-10T04:00:00Z");
		assertThat(steps.get(1).get("at").asString()).isEqualTo("2026-03-11T04:00:00Z");
		assertThat(steps.get(2).get("at").asString()).isEqualTo("2026-03-12T04:00:00Z");
		assertNotReached(steps, 3, 6);
	}

	@Test
	void everyStepKeepsItsOwnDateAndNoneIsMixedUpWithAnother() throws Exception {
		long id = insertOrder(OrderStatus.COMPLETED, FulfilmentType.DELIVERY);
		// Not a real lifecycle (an order is never both completed and cancelled): six different dates, so a step that
		// shows another step's date is caught.
		jdbc.update("""
				UPDATE orders SET created_at = '2026-03-10T04:00:00Z', confirmed_at = '2026-03-11T04:00:00Z',
				  ready_at = '2026-03-12T04:00:00Z', dispatched_at = '2026-03-13T04:00:00Z',
				  completed_at = '2026-03-14T04:00:00Z', cancelled_at = '2026-03-15T04:00:00Z' WHERE id = ?""", id);

		JsonNode steps = stepsOf(body(lookup(orderNoInDatabase(id), "0771234567")));

		assertThat(statusesOf(steps)).containsExactlyElementsOf(LIFECYCLE);
		for (int i = 0; i < 6; i++) {
			assertThat(steps.get(i).get("at").asString()).as(LIFECYCLE.get(i)).isEqualTo("2026-03-1" + i + "T04:00:00Z");
		}
	}

	// --- my order ------------------------------------------------------------------------------------------------------

	@Test
	void myOrderShowsTheDateOfEachStepReachedSoFar() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		Reply placed = placeAs(mine, orderBody(uniqueEmail(), List.of(line(serum, 1))));
		String orderNo = orderNoOf(placed);
		jdbc.update("""
				UPDATE orders SET status = 'CONFIRMED', confirmed_at = '2026-03-11T04:00:00Z' WHERE order_no = ?""",
				orderNo);

		Reply reply = asCustomer(mine, "/api/v1/me/orders/" + orderNo);

		assertThat(reply.status()).isEqualTo(200);
		JsonNode order = body(reply);
		JsonNode steps = stepsOf(order);
		assertThat(statusesOf(steps)).containsExactlyElementsOf(LIFECYCLE);
		assertThat(steps.get(0).get("at").asString()).isEqualTo(order.get("createdAt").asString());
		assertThat(steps.get(1).get("at").asString()).isEqualTo("2026-03-11T04:00:00Z");
		assertNotReached(steps, 2, 6);
	}

	// --- the owner moves an order along --------------------------------------------------------------------------------

	@Test
	void whenTheOwnerConfirmsAnOrderTheCustomerSeesTheNewStepAndTheOwnerSeesTheSameSteps() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String orderNo = orderNoOf(place(orderBody(uniqueEmail(), List.of(line(serum, 1)))));
		long id = jdbc.queryForObject("SELECT id FROM orders WHERE order_no = ?", Long.class, orderNo);

		assertThat(moveTo(id, "CONFIRMED").status()).isEqualTo(200);

		JsonNode customerSteps = stepsOf(body(lookup(orderNo, "0771234567")));
		JsonNode ownerSteps = stepsOf(body(ownerGet(ADMIN_ORDERS + "/" + id)));
		assertThat(Instant.parse(customerSteps.get(1).get("at").asString()))
				.isBetween(Instant.now().minusSeconds(60), Instant.now().plusSeconds(60));
		assertNotReached(customerSteps, 2, 6);
		assertThat(customerSteps).isEqualTo(ownerSteps);
	}

	@Test
	void aCancelledOrderShowsWhenItWasCancelled() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		String orderNo = orderNoOf(place(orderBody(uniqueEmail(), List.of(line(serum, 1)))));
		long id = jdbc.queryForObject("SELECT id FROM orders WHERE order_no = ?", Long.class, orderNo);

		assertThat(moveTo(id, "CANCELLED").status()).isEqualTo(200);

		JsonNode reply = body(lookup(orderNo, "0771234567"));
		JsonNode steps = stepsOf(reply);
		assertThat(reply.get("status").asString()).isEqualTo("CANCELLED");
		assertThat(Instant.parse(steps.get(5).get("at").asString()))
				.isBetween(Instant.now().minusSeconds(60), Instant.now().plusSeconds(60));
		assertNotReached(steps, 1, 5);
	}

}
