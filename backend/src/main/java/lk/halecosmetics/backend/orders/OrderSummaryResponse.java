package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;
import java.time.Instant;

// One row of a customer's order history: enough for the list, without the lines. The whole order is one more request.
public record OrderSummaryResponse(
		String orderNo,
		OrderStatus status,
		FulfilmentType fulfilmentType,
		BigDecimal total,
		Instant createdAt) {

	static OrderSummaryResponse from(Order order) {
		return new OrderSummaryResponse(order.getOrderNo(), order.getStatus(), order.getFulfilmentType(),
				order.getTotal(), order.getCreatedAt());
	}

}
