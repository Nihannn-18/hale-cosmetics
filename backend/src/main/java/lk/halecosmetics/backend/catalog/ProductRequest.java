package lk.halecosmetics.backend.catalog;

import java.math.BigDecimal;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

// The owner's form for a product (POST to create, PUT to replace). The price has at most two decimals and is
// refused, not rounded, when it has more.
public record ProductRequest(
		@NotNull Long categoryId,
		@NotBlank @Size(max = 150) String name,
		@Size(max = 4000) String description,
		@Size(max = 4000) String howToUse,
		@Size(max = 50) String sizeLabel,
		@NotNull PackagingType packagingType,
		@NotNull @DecimalMin("0.00") @Digits(integer = 10, fraction = 2) BigDecimal price,
		@NotNull Boolean inStock,
		@NotNull Boolean active) {

	// Spaces around text are dropped, and optional text that is only spaces counts as not set.
	public ProductRequest {
		name = Text.trimmed(name);
		description = Text.blankToNull(description);
		howToUse = Text.blankToNull(howToUse);
		sizeLabel = Text.blankToNull(sizeLabel);
	}

	Product.Details toDetails() {
		return new Product.Details(name, description, howToUse, sizeLabel, packagingType, price, inStock, active);
	}

}
