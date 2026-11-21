package lk.halecosmetics.backend.inventory;

import java.time.LocalDate;

import org.springframework.data.jpa.domain.Specification;

// The filters of the purchase history, each a small piece that can be combined with the others (a Specification is "a condition
// for a query", so the page can ask for any mix of material and dates without a method for every combination).
final class PurchaseSpecifications {

	private PurchaseSpecifications() {
	}

	static Specification<RawMaterialPurchase> ofMaterial(Long materialId) {
		return (purchase, query, builder) -> builder.equal(purchase.get("material").get("id"), materialId);
	}

	static Specification<RawMaterialPurchase> onOrAfter(LocalDate from) {
		return (purchase, query, builder) -> builder.greaterThanOrEqualTo(purchase.get("purchaseDate"), from);
	}

	static Specification<RawMaterialPurchase> onOrBefore(LocalDate to) {
		return (purchase, query, builder) -> builder.lessThanOrEqualTo(purchase.get("purchaseDate"), to);
	}

}
