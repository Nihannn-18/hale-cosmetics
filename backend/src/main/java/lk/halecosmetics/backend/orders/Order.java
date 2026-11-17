package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.hibernate.annotations.BatchSize;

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

	// When each step was reached (empty until it is). PLACED is createdAt.
	@Column(name = "confirmed_at")
	private Instant confirmedAt;

	@Column(name = "ready_at")
	private Instant readyAt;

	@Column(name = "dispatched_at")
	private Instant dispatchedAt;

	@Column(name = "completed_at")
	private Instant completedAt;

	@Column(name = "cancelled_at")
	private Instant cancelledAt;

	// The lines belong to the order: saving the order saves them (cascade), and a line cannot exist without it.
	// Batch size 100 is the most orders one history page can hold: when the page reads the lines of its orders, they
	// are loaded together in one query ("where order_id in (...)") and not one query per order.
	@OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("id ASC")
	@BatchSize(size = 100)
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
		order.subtotal = OrderItem.sumOf(lines.stream().map(OrderItem::getLineTotal).toList());
		order.deliveryFee = deliveryFee;
		order.total = order.subtotal.add(deliveryFee);
		return order;
	}

	// Moves the order to the next status and records when. Which moves are allowed is decided by OrderStatus; this
	// refuses an illegal one as a last line of defence, so no code path can break the lifecycle.
	void moveTo(OrderStatus target, Instant when) {
		if (!status.canMoveTo(target, fulfilmentType)) {
			throw new IllegalStateException(
					"A " + fulfilmentType + " order that is " + status + " cannot be moved to " + target + ".");
		}
		switch (target) {
			case CONFIRMED -> confirmedAt = when;
			case READY -> readyAt = when;
			case DISPATCHED -> dispatchedAt = when;
			case COMPLETED -> completedAt = when;
			case CANCELLED -> cancelledAt = when;
			case PLACED -> throw new IllegalStateException("An order is placed only once, when it is created.");
		}
		status = target;
	}

	// When the order reached a status, or null if it has not (yet).
	public Instant reachedAt(OrderStatus reached) {
		return switch (reached) {
			case PLACED -> getCreatedAt();
			case CONFIRMED -> confirmedAt;
			case READY -> readyAt;
			case DISPATCHED -> dispatchedAt;
			case COMPLETED -> completedAt;
			case CANCELLED -> cancelledAt;
		};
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
