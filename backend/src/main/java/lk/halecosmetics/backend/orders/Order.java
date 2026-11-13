package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OrderBy;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.common.BaseEntity;

// An order. "Order" is also an SQL keyword, which is why the table is called orders. The totals are worked out when
// the order is placed (subtotal from the lines, plus the delivery fee) and never change afterwards.
@Entity
@Table(name = "orders")
public class Order extends BaseEntity {

	@Column(name = "order_no", nullable = false, updatable = false, length = 20)
	private String orderNo;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "customer_id", nullable = false)
	private Customer customer;

	@Enumerated(EnumType.STRING)
	@Column(name = "fulfilment_type", nullable = false, length = 20)
	private FulfilmentType fulfilmentType;

	@Column(name = "delivery_address", length = 500)
	private String deliveryAddress;

	@Enumerated(EnumType.STRING)
	@Column(name = "payment_preference", nullable = false, length = 20)
	private PaymentPreference paymentPreference;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private OrderStatus status;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal subtotal;

	@Column(name = "delivery_fee", nullable = false, precision = 12, scale = 2)
	private BigDecimal deliveryFee;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal total;

	@Column(length = 1000)
	private String notes;

	// The lines belong to the order: saving the order saves them (cascade), and a line cannot exist without it.
	@OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("id ASC")
	private List<OrderItem> items = new ArrayList<>();

	protected Order() {
		// JPA needs a no-argument constructor
	}

	// Every order starts PLACED. The caller has already decided the delivery fee (zero for collection).
	static Order place(String orderNo, Customer customer, FulfilmentType fulfilmentType, String deliveryAddress,
			PaymentPreference paymentPreference, String notes, BigDecimal deliveryFee, List<OrderItem> lines) {
		Order order = new Order();
		order.orderNo = orderNo;
		order.customer = customer;
		order.fulfilmentType = fulfilmentType;
		order.deliveryAddress = deliveryAddress;
		order.paymentPreference = paymentPreference;
		order.notes = notes;
		order.status = OrderStatus.PLACED;
		for (OrderItem line : lines) {
			line.belongsTo(order);
			order.items.add(line);
		}
		order.subtotal = lines.stream().map(OrderItem::getLineTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
		order.deliveryFee = deliveryFee;
		order.total = order.subtotal.add(deliveryFee);
		return order;
	}

	public String getOrderNo() {
		return orderNo;
	}

	public Customer getCustomer() {
		return customer;
	}

	public FulfilmentType getFulfilmentType() {
		return fulfilmentType;
	}

	public String getDeliveryAddress() {
		return deliveryAddress;
	}

	public PaymentPreference getPaymentPreference() {
		return paymentPreference;
	}

	public OrderStatus getStatus() {
		return status;
	}

	public BigDecimal getSubtotal() {
		return subtotal;
	}

	public BigDecimal getDeliveryFee() {
		return deliveryFee;
	}

	public BigDecimal getTotal() {
		return total;
	}

	public String getNotes() {
		return notes;
	}

	public List<OrderItem> getItems() {
		return Collections.unmodifiableList(items);
	}

}
