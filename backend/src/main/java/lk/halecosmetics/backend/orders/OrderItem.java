package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.catalog.Product;
import lk.halecosmetics.backend.common.BaseEntity;

// One line of an order. The product's name and price are COPIED here when the order is placed (rule R7), so a later
// price change or rename never alters an order that already exists. productId only links back to the catalogue.
@Entity
@Table(name = "order_items")
public class OrderItem extends BaseEntity {

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "order_id", nullable = false)
	private Order order;

	@Column(name = "product_id", nullable = false)
	private Long productId;

	@Column(name = "product_name", nullable = false, length = 150)
	private String productName;

	@Column(name = "unit_price", nullable = false, precision = 12, scale = 2)
	private BigDecimal unitPrice;

	@Column(nullable = false)
	private int quantity;

	@Column(name = "line_total", nullable = false, precision = 12, scale = 2)
	private BigDecimal lineTotal;

	protected OrderItem() {
		// JPA needs a no-argument constructor
	}

	// The price comes from the stored product, never from the request. The line total is worked out here.
	static OrderItem of(Product product, int quantity) {
		OrderItem item = new OrderItem();
		item.productId = product.getId();
		item.productName = product.getName();
		item.unitPrice = product.getPrice();
		item.quantity = quantity;
		item.lineTotal = lineTotal(product.getPrice(), quantity);
		return item;
	}

	// The ONE place a line total is worked out, so a quote and a placed order can never disagree.
	static BigDecimal lineTotal(BigDecimal unitPrice, int quantity) {
		return unitPrice.multiply(BigDecimal.valueOf(quantity));
	}

	// The ONE place line totals are added up. It starts from 0.00, so an empty sum still has two decimals.
	static BigDecimal sumOf(java.util.Collection<BigDecimal> lineTotals) {
		return lineTotals.stream().reduce(BigDecimal.ZERO.setScale(2), BigDecimal::add);
	}

	void belongsTo(Order order) {
		this.order = order;
	}

	public Long getProductId() {
		return productId;
	}

	public String getProductName() {
		return productName;
	}

	public BigDecimal getUnitPrice() {
		return unitPrice;
	}

	public int getQuantity() {
		return quantity;
	}

	public BigDecimal getLineTotal() {
		return lineTotal;
	}

}
