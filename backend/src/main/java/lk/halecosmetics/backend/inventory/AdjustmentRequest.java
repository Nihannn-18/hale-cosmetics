package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;

import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// The body of POST /admin/stock-adjustments: a change, up or down, with the reason for it. There is no type here: whatever is
// sent for one is not read, so an adjustment can never be recorded as usage (rule R5).
public record AdjustmentRequest(
		@NotNull(message = "Choose the material.") Long materialId,
		@NotNull(message = "Enter the change.") @Digits(integer = 9, fraction = 3, message = "Use at most 9 digits and 3 decimals.") BigDecimal quantityChange,
		@NotBlank(message = "Say why the stock is changing.") @Size(max = 300, message = "The reason must be 300 characters or fewer.") String reason) {

	public AdjustmentRequest {
		reason = Text.trimmed(reason);
	}

}
