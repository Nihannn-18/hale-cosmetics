package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;
import java.time.Instant;

import com.fasterxml.jackson.annotation.JsonInclude;

// One change to one material's stock: a PURCHASE (with the purchase it belongs to) or an ADJUSTMENT (with its reason). The change
// is signed: a purchase is always positive, an adjustment may be either.
public record StockMovementResponse(
		Long id,
		Long materialId,
		String material,
		String unit,
		MovementType type,
		BigDecimal quantityChange,
		@JsonInclude(JsonInclude.Include.NON_NULL) String reason,
		@JsonInclude(JsonInclude.Include.NON_NULL) Long purchaseId,
		Instant createdAt) {

	static StockMovementResponse from(StockMovement movement) {
		RawMaterial material = movement.getMaterial();
		return new StockMovementResponse(movement.getId(), material.getId(), material.getName(), material.getUnit(),
				movement.getType(), movement.getQuantityChange(), movement.getReason(), movement.getReferenceId(),
				movement.getCreatedAt());
	}

}
