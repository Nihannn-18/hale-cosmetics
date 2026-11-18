package lk.halecosmetics.backend.inventory;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// The body of POST and PUT /admin/suppliers. The phone is free text (a supplier may be abroad), up to what the column holds.
public record SupplierRequest(
		@NotBlank(message = "Enter the supplier's name.") @Size(max = 150, message = "The name must be 150 characters or fewer.") String name,
		@Size(max = 20, message = "The phone must be 20 characters or fewer.") String phone) {

	// What was typed is trimmed, and a phone of only spaces counts as none.
	public SupplierRequest {
		name = Text.trimmed(name);
		phone = Text.blankToNull(phone);
	}

}
