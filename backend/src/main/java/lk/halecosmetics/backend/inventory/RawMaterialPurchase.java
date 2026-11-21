package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

// What was bought: a quantity of a material for a total the owner typed from the supplier's invoice. The unit cost is worked out
// from the total (four decimals) for the materials list; the monthly report adds up the totals. A purchase is never changed or
// deleted once written (rule R5: it is stock received, never consumption).
@Entity
@Table(name = "raw_material_purchases")
public class RawMaterialPurchase extends BaseEntity {

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "material_id", nullable = false, updatable = false)
	private RawMaterial material;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "supplier_id", updatable = false)
	private Supplier supplier;

	@Column(name = "purchase_date", nullable = false, updatable = false)
	private LocalDate purchaseDate;

	@Column(nullable = false, precision = 12, scale = 3, updatable = false)
	private BigDecimal quantity;

	@Column(name = "unit_cost", nullable = false, precision = 14, scale = 4, updatable = false)
	private BigDecimal unitCost;

	@Column(name = "total_cost", nullable = false, precision = 12, scale = 2, updatable = false)
	private BigDecimal totalCost;

	protected RawMaterialPurchase() {
		// JPA needs a no-argument constructor
	}

	public RawMaterialPurchase(RawMaterial material, Supplier supplier, LocalDate purchaseDate, BigDecimal quantity,
			BigDecimal unitCost, BigDecimal totalCost) {
		this.material = material;
		this.supplier = supplier;
		this.purchaseDate = purchaseDate;
		this.quantity = quantity;
		this.unitCost = unitCost;
		this.totalCost = totalCost;
	}

	public RawMaterial getMaterial() {
		return material;
	}

	public Supplier getSupplier() {
		return supplier;
	}

	public LocalDate getPurchaseDate() {
		return purchaseDate;
	}

	public BigDecimal getQuantity() {
		return quantity;
	}

	public BigDecimal getUnitCost() {
		return unitCost;
	}

	public BigDecimal getTotalCost() {
		return totalCost;
	}

}
