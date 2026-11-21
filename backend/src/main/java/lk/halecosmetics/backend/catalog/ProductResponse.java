package lk.halecosmetics.backend.catalog;

import java.math.BigDecimal;

// What the API sends for a product. Entities are never returned directly.
public record ProductResponse(
		Long id,
		String name,
		String description,
		String howToUse,
		String sizeLabel,
		BigDecimal price,
		Long categoryId,
		String categoryName,
		PackagingType packagingType,
		String imageUrl,
		String imageAlt,
		boolean inStock) {

	static ProductResponse from(Product product) {
		return new ProductResponse(
				product.getId(),
				product.getName(),
				product.getDescription(),
				product.getHowToUse(),
				product.getSizeLabel(),
				product.getPrice(),
				product.getCategory().getId(),
				product.getCategory().getName(),
				product.getPackagingType(),
				product.getImageUrl(),
				product.getImageAlt(),
				product.isInStock());
	}

}
