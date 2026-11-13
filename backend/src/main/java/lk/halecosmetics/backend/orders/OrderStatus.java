package lk.halecosmetics.backend.orders;

// The order lifecycle: PLACED, CONFIRMED, then READY (collection) or DISPATCHED (delivery), then COMPLETED.
// CANCELLED is possible only from PLACED or CONFIRMED. The words match the CHECK constraint on orders.status.
// Moving along the lifecycle (and refusing illegal moves) comes with the owner's order screens.
public enum OrderStatus {
	PLACED, CONFIRMED, READY, DISPATCHED, COMPLETED, CANCELLED
}
