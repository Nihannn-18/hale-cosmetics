package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

// One line of an invoice. The description and the unit price are copied when the invoice is made and never change, whatever the
// product or the service costs later (rule R7).
@Entity
@Table(name = "invoice_lines")
public class InvoiceLine extends BaseEntity {

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "invoice_id", nullable = false, updatable = false)
	private Invoice invoice;

	@Column(nullable = false, updatable = false, length = 250)
	private String description;

	@Column(nullable = false, updatable = false)
	private int quantity;

	@Column(name = "unit_price", nullable = false, updatable = false, precision = 12, scale = 2)
	private BigDecimal unitPrice;

	@Column(name = "line_total", nullable = false, updatable = false, precision = 12, scale = 2)
	private BigDecimal lineTotal;

	protected InvoiceLine() {
	}

	// The line total is worked out here, from the price and the quantity: nothing else decides it.
	InvoiceLine(Invoice invoice, String description, int quantity, BigDecimal unitPrice) {
		this.invoice = invoice;
		this.description = description;
		this.quantity = quantity;
		this.unitPrice = unitPrice.setScale(2);
		this.lineTotal = this.unitPrice.multiply(BigDecimal.valueOf(quantity));
	}

	public String getDescription() {
		return description;
	}

	public int getQuantity() {
		return quantity;
	}

	public BigDecimal getUnitPrice() {
		return unitPrice;
	}

	public BigDecimal getLineTotal() {
		return lineTotal;
	}

}
