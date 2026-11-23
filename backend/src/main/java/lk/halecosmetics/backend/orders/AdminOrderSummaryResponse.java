package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

// One row of the owner's order list: the columns of the design (reference, customer, date, total, status) and what
// the filters and the row's detail link need. nextStatuses is what the owner may do to the order from here (the
// same answer as the detail's), so the list's quick buttons never repeat the lifecycle rules.
public record AdminOrderSummaryResponse(
		Long id,
		String orderNo,
		OrderStatus status,
		FulfilmentType fulfilmentType,
		PaymentPreference paymentPreference,
		String customerName,
		String customerPhone,
		BigDecimal total,
		Instant createdAt,
		List<OrderStatus> nextStatuses) {

	static AdminOrderSummaryResponse from(Order order) {
		return new AdminOrderSummaryResponse(order.getId(), order.getOrderNo(), order.getStatus(),
				order.getFulfilmentType(), order.getPaymentPreference(), order.getCustomer().getFullName(),
				order.getCustomer().getPhone(), order.getTotal(), order.getCreatedAt(),
				order.getStatus().nextFor(order.getFulfilmentType()));
	}

}
