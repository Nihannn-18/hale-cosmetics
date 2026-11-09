package lk.halecosmetics.backend.catalog;

import java.math.BigDecimal;

// A product as the owner sees it: everything the shop shows, plus whether it is switched on.
public record AdminProductResponse(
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
		boolean inStock,
		boolean active) {

	static AdminProductResponse from(Product product) {
		return new AdminProductResponse(product.getId(), product.getName(), product.getDescription(),
				product.getHowToUse(), product.getSizeLabel(), product.getPrice(), product.getCategory().getId(),
				product.getCategory().getName(), product.getPackagingType(), product.getImageUrl(),
				product.getImageAlt(), product.isInStock(), product.isActive());
	}

}
