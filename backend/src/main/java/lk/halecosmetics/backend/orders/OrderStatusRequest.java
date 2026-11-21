package lk.halecosmetics.backend.orders;

import jakarta.validation.constraints.NotNull;

// The body of PATCH /admin/orders/{id}/status: the status to move to. A word that is not a status is refused with 400
// before it gets here.
public record OrderStatusRequest(@NotNull(message = "Choose a status.") OrderStatus status) {
}
