package lk.halecosmetics.backend.orders;

import java.util.List;
import java.util.Locale;

// The order lifecycle: PLACED, CONFIRMED, then READY (collection) or DISPATCHED (delivery), then COMPLETED.
// CANCELLED is possible only from PLACED or CONFIRMED. The words match the CHECK constraint on orders.status.
//
// This is the ONE place the rules live. The owner's status buttons (nextStatuses) and the 409 for an illegal move
// both come from nextFor, so they can never disagree.
public enum OrderStatus {
	PLACED, CONFIRMED, READY, DISPATCHED, COMPLETED, CANCELLED;

	// Where an order in this status may go next, in the order the buttons are shown. A switch over an enum lists every
	// status; the compiler refuses to build if a new status is added and not decided here.
	public List<OrderStatus> nextFor(FulfilmentType fulfilmentType) {
		return switch (this) {
			case PLACED -> List.of(CONFIRMED, CANCELLED);
			case CONFIRMED -> List.of(fulfilmentType == FulfilmentType.DELIVERY ? DISPATCHED : READY, CANCELLED);
			case READY, DISPATCHED -> List.of(COMPLETED);
			case COMPLETED, CANCELLED -> List.of();
		};
	}

	public boolean canMoveTo(OrderStatus target, FulfilmentType fulfilmentType) {
		return nextFor(fulfilmentType).contains(target);
	}

	// The word as the owner reads it: Placed, Confirmed, Ready, Dispatched, Completed, Cancelled.
	public String label() {
		return name().charAt(0) + name().substring(1).toLowerCase(Locale.ROOT);
	}
}
