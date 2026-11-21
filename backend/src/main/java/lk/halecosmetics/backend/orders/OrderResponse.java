package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

// An order as the customer sees it. Money is sent as strings with two decimals (see JsonConfig). customerPhone is the
// number stored with the customer (94771234567, the form every phone is saved in); the address is there for delivery.
// steps has all six statuses with the date each was reached (null until then), for the Track page's stepper.
public record OrderResponse(
		String orderNo,
		OrderStatus status,
		FulfilmentType fulfilmentType,
		PaymentPreference paymentPreference,
		String customerPhone,
		@JsonInclude(JsonInclude.Include.NON_NULL) String deliveryAddress,
		List<Item> items,
		BigDecimal subtotal,
		BigDecimal deliveryFee,
		BigDecimal total,
		@JsonInclude(JsonInclude.Include.NON_NULL) BankTransferDetails bankTransferDetails,
		List<OrderStep> steps,
		Instant createdAt) {

	public record Item(String productName, BigDecimal unitPrice, int quantity, BigDecimal lineTotal) {
	}

	// Present only for a bank transfer, and only when the owner has set the bank details up.
	public record BankTransferDetails(String bank, String accountName, String accountNumber, String note) {
	}

	static OrderResponse from(Order order, BankTransferDetails bankTransferDetails) {
		List<Item> items = order.getItems().stream()
				.map(item -> new Item(item.getProductName(), item.getUnitPrice(), item.getQuantity(),
						item.getLineTotal()))
				.toList();
		return new OrderResponse(order.getOrderNo(), order.getStatus(), order.getFulfilmentType(),
				order.getPaymentPreference(), order.getCustomer().getPhone(), order.getDeliveryAddress(), items,
				order.getSubtotal(), order.getDeliveryFee(), order.getTotal(), bankTransferDetails,
				OrderStep.allOf(order), order.getCreatedAt());
	}

}
