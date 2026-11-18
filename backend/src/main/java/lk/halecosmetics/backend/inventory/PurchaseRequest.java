package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;

// The body of POST /admin/purchases. The owner types the total from the supplier's invoice and the server works the unit cost
// out; there is no unit cost here, and nothing sent for one is read. A date left out means today.
public record PurchaseRequest(
		@NotNull(message = "Choose the material.") Long materialId,
		Long supplierId,
		LocalDate purchaseDate,
		@NotNull(message = "Enter the quantity.") @DecimalMin(value = "0", inclusive = false, message = "The quantity must be more than nothing.")
		@Digits(integer = 9, fraction = 3, message = "Use at most 9 digits and 3 decimals.") BigDecimal quantity,
		@NotNull(message = "Enter the total cost.") @DecimalMin(value = "0", message = "The total cost cannot be negative.")
		@Digits(integer = 10, fraction = 2, message = "Use at most 10 digits and 2 decimals.") BigDecimal totalCost) {
}
