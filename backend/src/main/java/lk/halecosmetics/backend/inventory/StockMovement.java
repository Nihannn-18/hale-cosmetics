package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

// One change to one material's stock, written in the same transaction as the change itself and never edited or deleted: a
// correction is a new adjustment. A material's quantity in hand is always the sum of its movements (docs/03, section 4.5).
@Entity
@Table(name = "stock_movements")
public class StockMovement extends BaseEntity {

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "material_id", nullable = false, updatable = false)
	private RawMaterial material;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 15, updatable = false)
	private MovementType type;

	@Column(name = "quantity_change", nullable = false, precision = 12, scale = 3, updatable = false)
	private BigDecimal quantityChange;

	// The purchase a PURCHASE movement belongs to; none for an adjustment.
	@Column(name = "reference_id", updatable = false)
	private Long referenceId;

	@Column(length = 300, updatable = false)
	private String reason;

	protected StockMovement() {
		// JPA needs a no-argument constructor
	}

	private StockMovement(RawMaterial material, MovementType type, BigDecimal quantityChange, Long referenceId, String reason) {
		this.material = material;
		this.type = type;
		this.quantityChange = quantityChange;
		this.referenceId = referenceId;
		this.reason = reason;
	}

	public static StockMovement purchase(RawMaterial material, RawMaterialPurchase purchase) {
		return new StockMovement(material, MovementType.PURCHASE, purchase.getQuantity(), purchase.getId(), null);
	}

	public static StockMovement adjustment(RawMaterial material, BigDecimal quantityChange, String reason) {
		return new StockMovement(material, MovementType.ADJUSTMENT, quantityChange, null, reason);
	}

	public RawMaterial getMaterial() {
		return material;
	}

	public MovementType getType() {
		return type;
	}

	public BigDecimal getQuantityChange() {
		return quantityChange;
	}

	public Long getReferenceId() {
		return referenceId;
	}

	public String getReason() {
		return reason;
	}

}
