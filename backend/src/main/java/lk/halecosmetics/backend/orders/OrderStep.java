package lk.halecosmetics.backend.orders;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

// One step of an order's journey for the stepper: a status and when the order reached it. at is null until it has, and
// it is sent as null, not left out, so the page always has all six steps to draw. The owner's detail and the customer's
// views are built from the same list, so they can never disagree about when an order moved.
public record OrderStep(OrderStatus status, Instant at) {

	// All six statuses in lifecycle order (the order OrderStatus declares them in).
	static List<OrderStep> allOf(Order order) {
		return Arrays.stream(OrderStatus.values()).map(status -> new OrderStep(status, order.reachedAt(status)))
				.toList();
	}

}
