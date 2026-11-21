package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

// One row of a customer's order history: enough for the list, without the lines. itemsSummary is the short line the
// account page shows under the reference ("Alpha Arbutin Serum ×2, SPF Cream"). The whole order is one more request.
public record OrderSummaryResponse(
		String orderNo,
		OrderStatus status,
		FulfilmentType fulfilmentType,
		String itemsSummary,
		BigDecimal total,
		Instant createdAt) {

	// How many products are named before the rest are only counted.
	static final int NAMES_SHOWN = 3;

	static OrderSummaryResponse from(Order order) {
		return new OrderSummaryResponse(order.getOrderNo(), order.getStatus(), order.getFulfilmentType(),
				summarise(order.getItems()), order.getTotal(), order.getCreatedAt());
	}

	// The names are the ones copied when the order was placed (rule R7), in the order they were ordered. A quantity is
	// shown only above one. After three names the rest are counted: "A ×2, B, C and 2 more".
	static String summarise(List<OrderItem> items) {
		String named = String.join(", ", items.stream().limit(NAMES_SHOWN).map(OrderSummaryResponse::describe).toList());
		int rest = items.size() - NAMES_SHOWN;
		return rest > 0 ? named + " and " + rest + " more" : named;
	}

	private static String describe(OrderItem item) {
		return item.getQuantity() > 1 ? item.getProductName() + " ×" + item.getQuantity() : item.getProductName();
	}

}
