package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

// Something Hale buys to make its products: a name, a unit, a minimum (the low-stock threshold) and the quantity in hand.
// The quantity in hand is never set from outside: only a purchase or a manual adjustment changes it, and each writes a stock
// movement in the same transaction (docs/03, section 4.5). Materials are switched off, never deleted, so old purchases can
// always point at them.
@Entity
@Table(name = "raw_materials")
public class RawMaterial extends BaseEntity {

	@Column(nullable = false, length = 150)
	private String name;

	@Column(nullable = false, length = 10)
	private String unit;

	// Lazy: the supplier is only loaded when asked for (the list loads it in the same query).
	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "supplier_id")
	private Supplier supplier;

	@Column(name = "low_stock_threshold", nullable = false, precision = 12, scale = 3)
	private BigDecimal lowStockThreshold;

	@Column(name = "current_stock", nullable = false, precision = 12, scale = 3)
	private BigDecimal currentStock;

	@Column(nullable = false)
	private boolean active;

	protected RawMaterial() {
		// JPA needs a no-argument constructor
	}

	public record Details(String name, String unit, BigDecimal lowStockThreshold, boolean active) {
	}

	// A new material starts with nothing in hand; opening stock is entered as the first adjustment.
	public static RawMaterial create(Details details, Supplier supplier) {
		RawMaterial material = new RawMaterial();
		material.currentStock = BigDecimal.ZERO.setScale(3);
		material.replaceWith(details, supplier);
		return material;
	}

	// Everything the owner may edit. The quantity in hand is not here on purpose.
	public void replaceWith(Details details, Supplier supplier) {
		this.name = details.name();
		this.unit = details.unit();
		this.supplier = supplier;
		this.lowStockThreshold = details.lowStockThreshold().setScale(3);
		this.active = details.active();
	}

	// The only way the quantity in hand changes: by an amount that a stock movement records. The service has already checked there
	// is enough; this refuses to go below nothing as a last line of defence (the database refuses it too).
	void applyChange(BigDecimal change) {
		BigDecimal after = currentStock.add(change);
		if (after.signum() < 0) {
			throw new IllegalStateException("Stock cannot go below nothing.");
		}
		this.currentStock = after;
	}

	// On the low-stock list: switched on, and at or below its minimum (A11).
	public boolean isLow() {
		return active && currentStock.compareTo(lowStockThreshold) <= 0;
	}

	public String getName() {
		return name;
	}

	public String getUnit() {
		return unit;
	}

	public Supplier getSupplier() {
		return supplier;
	}

	public BigDecimal getLowStockThreshold() {
		return lowStockThreshold;
	}

	public BigDecimal getCurrentStock() {
		return currentStock;
	}

	public boolean isActive() {
		return active;
	}

}
