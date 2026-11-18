package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

// The body of POST and PUT /admin/materials. There is no quantity in hand in it: only purchases and adjustments change that
// (anything sent for it is simply not read). The one exception is openingStock on a new material, which is written as the first
// adjustment.
public record MaterialRequest(
		@NotBlank(message = "Enter the material's name.") @Size(max = 150, message = "The name must be 150 characters or fewer.") String name,
		// @Pattern checks the text against a regular expression: one of the units the database allows.
		@NotNull(message = "Choose a unit.") @Pattern(regexp = "g|kg|ml|l|units", message = "Choose a unit: g, kg, ml, l or units.") String unit,
		Long supplierId,
		@NotNull(message = "Enter the minimum to keep in hand.") @DecimalMin(value = "0", message = "The minimum cannot be negative.")
		@Digits(integer = 9, fraction = 3, message = "Use at most 9 digits and 3 decimals.") BigDecimal lowStockThreshold,
		@NotNull(message = "Say whether the material is in use.") Boolean active,
		// Only for a new material: what is already in hand, which is recorded as the first adjustment ("Opening stock"). An edit
		// never reads it.
		@DecimalMin(value = "0", message = "The opening stock cannot be negative.")
		@Digits(integer = 9, fraction = 3, message = "Use at most 9 digits and 3 decimals.") BigDecimal openingStock) {

	public MaterialRequest {
		name = Text.trimmed(name);
	}

	RawMaterial.Details toDetails() {
		return new RawMaterial.Details(name, unit, lowStockThreshold, active);
	}

}
