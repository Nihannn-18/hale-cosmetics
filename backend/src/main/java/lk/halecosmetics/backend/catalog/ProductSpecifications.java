package lk.halecosmetics.backend.catalog;

import java.util.Locale;

import org.springframework.data.jpa.domain.Specification;

// Small query pieces that the service combines depending on which filters the request has.
final class ProductSpecifications {

	private static final char ESCAPE = '\\';

	private ProductSpecifications() {
	}

	static Specification<Product> active() {
		return (root, query, builder) -> builder.isTrue(root.get("active"));
	}

	static Specification<Product> activeIs(boolean active) {
		return (root, query, builder) -> builder.equal(root.get("active"), active);
	}

	static Specification<Product> inCategory(long categoryId) {
		return (root, query, builder) -> builder.equal(root.get("category").get("id"), categoryId);
	}

	// Case-insensitive "contains" on the name. % and _ are escaped so they match themselves.
	static Specification<Product> nameContains(String text) {
		String pattern = "%" + escapeLike(text.toLowerCase(Locale.ROOT)) + "%";
		return (root, query, builder) -> builder.like(builder.lower(root.get("name")), pattern, ESCAPE);
	}

	private static String escapeLike(String text) {
		return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
	}

}
