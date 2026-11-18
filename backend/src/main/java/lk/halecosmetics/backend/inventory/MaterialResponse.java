package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;

import com.fasterxml.jackson.annotation.JsonInclude;

// A raw material as the owner's pages need it. Quantities are sent as strings with their three decimals ("120.000"), so
// JavaScript never rounds them. `low` says whether it is on the low-stock list, so the pages hold no rule of their own.
public record MaterialResponse(
		Long id,
		String name,
		String unit,
		@JsonInclude(JsonInclude.Include.NON_NULL) SupplierRef supplier,
		BigDecimal lowStockThreshold,
		BigDecimal currentStock,
		boolean active,
		boolean low) {

	public record SupplierRef(Long id, String name) {
	}

	static MaterialResponse from(RawMaterial material) {
		Supplier supplier = material.getSupplier();
		return new MaterialResponse(material.getId(), material.getName(), material.getUnit(),
				supplier == null ? null : new SupplierRef(supplier.getId(), supplier.getName()),
				material.getLowStockThreshold(), material.getCurrentStock(), material.isActive(), material.isLow());
	}

}
