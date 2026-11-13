package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.auth.Customer;

// The order entity on its own: moving it records the date of that step and refuses an illegal move even if the caller
// forgot to check (the service checks first and answers 409; this is the last line of defence behind it).
class OrderMoveTests {

	private static Order order(FulfilmentType fulfilment) {
		Customer customer = Customer.guest("Nimali Perera", "94771234567", "nimali@orders.example.test");
		return Order.place("ORD-000001", customer, fulfilment,
				fulfilment == FulfilmentType.DELIVERY ? "12 Galle Road" : null, PaymentPreference.CASH, null,
				BigDecimal.ZERO.setScale(2), List.of());
	}

	@Test
	void aNewOrderIsPlacedAndHasReachedNothingElse() {
		Order order = order(FulfilmentType.DELIVERY);

		assertThat(order.getStatus()).isEqualTo(OrderStatus.PLACED);
		for (OrderStatus status : List.of(OrderStatus.CONFIRMED, OrderStatus.READY, OrderStatus.DISPATCHED,
				OrderStatus.COMPLETED, OrderStatus.CANCELLED)) {
			assertThat(order.reachedAt(status)).as(status.name()).isNull();
		}
	}

	@Test
	void aDeliveryOrderRecordsTheDateOfEachStepItPassesThrough() {
		Order order = order(FulfilmentType.DELIVERY);
		Instant confirmed = Instant.parse("2026-03-11T04:00:00Z");
		Instant dispatched = Instant.parse("2026-03-12T04:00:00Z");
		Instant completed = Instant.parse("2026-03-13T04:00:00Z");

		order.moveTo(OrderStatus.CONFIRMED, confirmed);
		order.moveTo(OrderStatus.DISPATCHED, dispatched);
		order.moveTo(OrderStatus.COMPLETED, completed);

		assertThat(order.getStatus()).isEqualTo(OrderStatus.COMPLETED);
		assertThat(order.reachedAt(OrderStatus.CONFIRMED)).isEqualTo(confirmed);
		assertThat(order.reachedAt(OrderStatus.DISPATCHED)).isEqualTo(dispatched);
		assertThat(order.reachedAt(OrderStatus.COMPLETED)).isEqualTo(completed);
		assertThat(order.reachedAt(OrderStatus.READY)).isNull();
		assertThat(order.reachedAt(OrderStatus.CANCELLED)).isNull();
	}

	@Test
	void aCollectionOrderGetsItsReadyDateAndACancelledOrderItsCancelledDate() {
		Order collected = order(FulfilmentType.COLLECTION);
		Order cancelled = order(FulfilmentType.COLLECTION);
		Instant when = Instant.parse("2026-03-11T04:00:00Z");

		collected.moveTo(OrderStatus.CONFIRMED, when);
		collected.moveTo(OrderStatus.READY, when.plusSeconds(60));
		cancelled.moveTo(OrderStatus.CANCELLED, when);

		assertThat(collected.reachedAt(OrderStatus.READY)).isEqualTo(when.plusSeconds(60));
		assertThat(collected.reachedAt(OrderStatus.DISPATCHED)).isNull();
		assertThat(cancelled.getStatus()).isEqualTo(OrderStatus.CANCELLED);
		assertThat(cancelled.reachedAt(OrderStatus.CANCELLED)).isEqualTo(when);
		assertThat(cancelled.reachedAt(OrderStatus.CONFIRMED)).isNull();
	}

	@Test
	void anIllegalMoveIsRefusedAndChangesNothing() {
		Order order = order(FulfilmentType.COLLECTION);

		assertThatThrownBy(() -> order.moveTo(OrderStatus.COMPLETED, Instant.now()))
				.isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> order.moveTo(OrderStatus.DISPATCHED, Instant.now()))
				.isInstanceOf(IllegalStateException.class);
		assertThat(order.getStatus()).isEqualTo(OrderStatus.PLACED);
		assertThat(order.reachedAt(OrderStatus.COMPLETED)).isNull();
		assertThat(order.reachedAt(OrderStatus.DISPATCHED)).isNull();
	}

	@Test
	void anOrderIsNeverMovedBackToPlaced() {
		Order order = order(FulfilmentType.COLLECTION);
		order.moveTo(OrderStatus.CONFIRMED, Instant.now());

		assertThatThrownBy(() -> order.moveTo(OrderStatus.PLACED, Instant.now()))
				.isInstanceOf(IllegalStateException.class);
		assertThat(order.getStatus()).isEqualTo(OrderStatus.CONFIRMED);
	}

}
