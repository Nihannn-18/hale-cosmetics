package lk.halecosmetics.backend.orders;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lk.halecosmetics.backend.orders.PlaceOrderRequest.Line;

// What the cart page sends to ask for a price: how the order would reach the customer, and the product ids and
// quantities. The same limits as placing an order. There is no price, line total, fee or total: the server works them
// out (rule R7), and if a client sends one anyway it is not read.
public record QuoteRequest(
		@NotNull(message = "Choose delivery or collection.") FulfilmentType fulfilmentType,
		@NotEmpty(message = "Add at least one product.")
		@Size(max = 20, message = "An order can have at most 20 different products.") List<@Valid @NotNull Line> items) {
}
