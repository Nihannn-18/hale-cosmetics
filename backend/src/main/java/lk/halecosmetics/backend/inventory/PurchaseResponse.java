package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

import com.fasterxml.jackson.annotation.JsonInclude;

// A purchase as the owner's pages need it, with the material's name and unit so a row can be drawn without another request.
// Quantities and money are sent as strings with their decimals so JavaScript never rounds them.
public record PurchaseResponse(
		Long id,
		Long materialId,
		String material,
		String unit,
		@JsonInclude(JsonInclude.Include.NON_NULL) MaterialResponse.SupplierRef supplier,
		LocalDate purchaseDate,
		BigDecimal quantity,
		BigDecimal unitCost,
		BigDecimal totalCost,
		Instant createdAt) {

	static PurchaseResponse from(RawMaterialPurchase purchase) {
		RawMaterial material = purchase.getMaterial();
		Supplier supplier = purchase.getSupplier();
		return new PurchaseResponse(purchase.getId(), material.getId(), material.getName(), material.getUnit(),
				supplier == null ? null : new MaterialResponse.SupplierRef(supplier.getId(), supplier.getName()),
				purchase.getPurchaseDate(), purchase.getQuantity(), purchase.getUnitCost(), purchase.getTotalCost(),
				purchase.getCreatedAt());
	}

}
