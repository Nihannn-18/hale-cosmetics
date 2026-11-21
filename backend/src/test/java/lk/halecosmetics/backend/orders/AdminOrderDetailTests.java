package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// GET /api/v1/admin/orders/{id} : everything the owner needs to process one order, including what the buttons may do
// next (nextStatuses) and the date of each step of the stepper.
class AdminOrderDetailTests extends AdminOrderTestBase {

	private static List<String> strings(JsonNode array) {
		List<String> values = new ArrayList<>();
		array.forEach(value -> values.add(value.asString()));
		return values;
	}

	@Test
	void theDetailHasTheCustomerTheLinesAndTheTotals() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		long cream = product("Zz Test Cream", "1750.50");
		String email = uniqueEmail();
		Reply placed = place(orderBodyWithNotes(email, serum, cream));
		String orderNo = orderNoOf(placed);
		long id = jdbc.queryForObject("SELECT id FROM orders WHERE order_no = ?", Long.class, orderNo);

		Reply reply = ownerGet(ADMIN_ORDERS + "/" + id);

		assertThat(reply.status()).isEqualTo(200);
		JsonNode order = body(reply);
		assertThat(order.get("id").asLong()).isEqualTo(id);
		assertThat(order.get("orderNo").asString()).isEqualTo(orderNo);
		assertThat(order.get("status").asString()).isEqualTo("PLACED");
		assertThat(order.get("fulfilmentType").asString()).isEqualTo("DELIVERY");
		assertThat(order.get("paymentPreference").asString()).isEqualTo("BANK_TRANSFER");
		assertThat(order.get("deliveryAddress").asString()).isEqualTo("12 Galle Road, Panadura");
		assertThat(order.get("notes").asString()).isEqualTo("Please call before delivery");
		JsonNode customer = order.get("customer");
		assertThat(customer.get("id").asLong()).isPositive();
		assertThat(customer.get("fullName").asString()).isEqualTo("Nimali Perera");
		assertThat(customer.get("phone").asString()).isEqualTo("94771234567");
		assertThat(customer.get("email").asString()).isEqualTo(email);
		assertThat(order.get("items")).hasSize(2);
		assertThat(order.get("items").get(0).get("productName").asString()).isEqualTo("Zz Test Serum");
		assertThat(order.get("items").get(0).get("unitPrice").asString()).isEqualTo("2000.00");
		assertThat(order.get("items").get(0).get("quantity").asInt()).isEqualTo(2);
		assertThat(order.get("items").get(0).get("lineTotal").asString()).isEqualTo("4000.00");
		assertThat(order.get("subtotal").asString()).isEqualTo("5750.50");
		assertThat(order.get("deliveryFee").asString()).isEqualTo("450.00");
		assertThat(order.get("total").asString()).isEqualTo("6200.50");
		assertThat(Instant.parse(order.get("createdAt").asString()))
				.isBetween(Instant.now().minusSeconds(60), Instant.now().plusSeconds(60));
	}

	private static java.util.Map<String, Object> orderBodyWithNotes(String email, long serum, long cream) {
		java.util.Map<String, Object> body = orderBody(email, List.of(line(serum, 2), line(cream, 1)));
		body.put("fulfilmentType", "DELIVERY");
		body.put("deliveryAddress", "12 Galle Road, Panadura");
		body.put("paymentPreference", "BANK_TRANSFER");
		body.put("notes", "Please call before delivery");
		return body;
	}

	@Test
	void aCollectionOrderHasNoAddressAndNoNotesInItsDetail() throws Exception {
		long id = insertOrder(OrderStatus.PLACED, FulfilmentType.COLLECTION);
		jdbc.update("UPDATE orders SET delivery_address = NULL, notes = NULL WHERE id = ?", id);

		Reply reply = ownerGet(ADMIN_ORDERS + "/" + id);

		// Guard against passing for nothing: the order was found, and it has no address or notes to show.
		assertThat(reply.status()).isEqualTo(200);
		JsonNode order = body(reply);
		assertThat(order.get("orderNo").asString()).isEqualTo(orderNoInDatabase(id));
		assertThat(order.has("deliveryAddress")).isFalse();
		assertThat(order.has("notes")).isFalse();
	}

	@Test
	void theStepperHasAllSixStepsInOrderWithTheDateOfEachOneReached() throws Exception {
		long id = insertOrder(OrderStatus.PLACED, FulfilmentType.COLLECTION);
		jdbc.update("""
				UPDATE orders SET created_at = '2026-03-10T04:00:00Z', confirmed_at = '2026-03-11T04:00:00Z',
				  status = 'CONFIRMED' WHERE id = ?""", id);

		JsonNode steps = body(ownerGet(ADMIN_ORDERS + "/" + id)).get("steps");

		List<String> names = new ArrayList<>();
		steps.forEach(step -> names.add(step.get("status").asString()));
		assertThat(names).containsExactly("PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED");
		assertThat(steps.get(0).get("at").asString()).isEqualTo("2026-03-10T04:00:00Z");
		assertThat(steps.get(1).get("at").asString()).isEqualTo("2026-03-11T04:00:00Z");
		for (int i = 2; i < 6; i++) {
			assertThat(steps.get(i).get("at").isNull()).as("step %d not reached yet", i).isTrue();
		}
	}

	@Test
	void nextStatusesAreWhatTheButtonsMayDoFromHere() throws Exception {
		assertThat(nextFor(OrderStatus.PLACED, FulfilmentType.COLLECTION)).containsExactly("CONFIRMED", "CANCELLED");
		assertThat(nextFor(OrderStatus.PLACED, FulfilmentType.DELIVERY)).containsExactly("CONFIRMED", "CANCELLED");
		assertThat(nextFor(OrderStatus.CONFIRMED, FulfilmentType.COLLECTION)).containsExactly("READY", "CANCELLED");
		assertThat(nextFor(OrderStatus.CONFIRMED, FulfilmentType.DELIVERY)).containsExactly("DISPATCHED", "CANCELLED");
		assertThat(nextFor(OrderStatus.READY, FulfilmentType.COLLECTION)).containsExactly("COMPLETED");
		assertThat(nextFor(OrderStatus.DISPATCHED, FulfilmentType.DELIVERY)).containsExactly("COMPLETED");
		assertThat(nextFor(OrderStatus.COMPLETED, FulfilmentType.COLLECTION)).isEmpty();
		assertThat(nextFor(OrderStatus.CANCELLED, FulfilmentType.DELIVERY)).isEmpty();
	}

	private List<String> nextFor(OrderStatus status, FulfilmentType fulfilment) throws Exception {
		long id = insertOrder(status, fulfilment);
		return strings(body(ownerGet(ADMIN_ORDERS + "/" + id)).get("nextStatuses"));
	}

	@Test
	void anOrderThatDoesNotExistIs404AndAnIdThatIsNotANumberIs400() throws Exception {
		Reply missing = ownerGet(ADMIN_ORDERS + "/999999999");

		assertThat(missing.status()).isEqualTo(404);
		assertThat(body(missing).get("code").asString()).isEqualTo("NOT_FOUND");
		assertThat(ownerGet(ADMIN_ORDERS + "/abc").status()).isEqualTo(400);
	}

}
