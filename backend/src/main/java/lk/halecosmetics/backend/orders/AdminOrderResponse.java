package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

import lk.halecosmetics.backend.auth.Customer;

// One order in full, for the owner. Unlike the customer's view it has the customer's email and the notes, the date of
// each step for the stepper (empty until reached), and nextStatuses: what the owner's buttons may do from here.
public record AdminOrderResponse(
		Long id,
		String orderNo,
		OrderStatus status,
		FulfilmentType fulfilmentType,
		PaymentPreference paymentPreference,
		CustomerInfo customer,
		@JsonInclude(JsonInclude.Include.NON_NULL) String deliveryAddress,
		@JsonInclude(JsonInclude.Include.NON_NULL) String notes,
		List<OrderResponse.Item> items,
		BigDecimal subtotal,
		BigDecimal deliveryFee,
		BigDecimal total,
		List<Step> steps,
		List<OrderStatus> nextStatuses,
		Instant createdAt) {

	public record CustomerInfo(Long id, String fullName, String phone, String email) {
	}

	// at is null until the order reaches that status; it is sent as null, not left out, so the stepper has all six.
	public record Step(OrderStatus status, Instant at) {
	}

	static AdminOrderResponse from(Order order) {
		Customer customer = order.getCustomer();
		List<OrderResponse.Item> items = order.getItems().stream()
				.map(item -> new OrderResponse.Item(item.getProductName(), item.getUnitPrice(), item.getQuantity(),
						item.getLineTotal()))
				.toList();
		List<Step> steps = Arrays.stream(OrderStatus.values())
				.map(status -> new Step(status, order.reachedAt(status))).toList();
		return new AdminOrderResponse(order.getId(), order.getOrderNo(), order.getStatus(), order.getFulfilmentType(),
				order.getPaymentPreference(),
				new CustomerInfo(customer.getId(), customer.getFullName(), customer.getPhone(), customer.getEmail()),
				order.getDeliveryAddress(), order.getNotes(), items, order.getSubtotal(), order.getDeliveryFee(),
				order.getTotal(), steps, order.getStatus().nextFor(order.getFulfilmentType()), order.getCreatedAt());
	}

}
