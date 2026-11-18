package lk.halecosmetics.backend.orders;

import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lk.halecosmetics.backend.auth.ContactDetails;

// What the website sends to place an order. There is deliberately no price, line total, subtotal, delivery fee or
// total: the server works all of them out (rule R7). If a client sends such a field anyway it is simply not read.
public record PlaceOrderRequest(
		@Valid ContactDetails customer,
		@NotNull(message = "Choose delivery or collection.") FulfilmentType fulfilmentType,
		@Size(max = 500, message = "The address must be 500 characters or fewer.") String deliveryAddress,
		@NotNull(message = "Choose cash or bank transfer.") PaymentPreference paymentPreference,
		@Size(max = 1000, message = "The notes must be 1000 characters or fewer.") String notes,
		@NotEmpty(message = "Add at least one product.")
		@Size(max = 20, message = "An order can have at most 20 different products.") List<@Valid @NotNull Line> items) {

	// Text people paste often has spaces around it, so everything is trimmed before it is checked or saved. Notes
	// and address that are only spaces count as not given.
	public PlaceOrderRequest {
		deliveryAddress = blankToNull(deliveryAddress);
		notes = blankToNull(notes);
	}

	// One product and how many. Only the id and the quantity count; the name and price come from the catalogue.
	public record Line(
			@NotNull(message = "Choose a product.") Long productId,
			@NotNull(message = "Enter a quantity.") @Min(value = 1, message = "The quantity must be at least 1.")
			@Max(value = 20, message = "You can order at most 20 of one product.") Integer quantity) {
	}

	private static String trimmed(String value) {
		return value == null ? null : value.trim();
	}

	private static String blankToNull(String value) {
		String trimmed = trimmed(value);
		return trimmed == null || trimmed.isEmpty() ? null : trimmed;
	}

}
