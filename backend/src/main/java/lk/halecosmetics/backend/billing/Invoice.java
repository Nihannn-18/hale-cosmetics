package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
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
import lk.halecosmetics.backend.booking.Appointment;
import lk.halecosmetics.backend.common.BaseEntity;
import lk.halecosmetics.backend.orders.Order;

// An invoice for exactly one order or one appointment. It is a document: the lines copy the names and prices when it is made
// (rule R7) and it is never edited. What has been paid is a separate thing, the payments recorded against it (rule R4), and the
// status follows from them. A wrong invoice is voided and replaced, never deleted, so its number is never reused.
@Entity
@Table(name = "invoices")
public class Invoice extends BaseEntity {

	private static final BigDecimal NOTHING = new BigDecimal("0.00");

	@Column(name = "invoice_no", nullable = false, updatable = false, length = 20)
	private String invoiceNo;

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "customer_id", nullable = false, updatable = false)
	private Customer customer;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "order_id", updatable = false)
	private Order order;

	@ManyToOne(fetch = FetchType.LAZY)
	@JoinColumn(name = "appointment_id", updatable = false)
	private Appointment appointment;

	@Column(name = "issue_date", nullable = false, updatable = false)
	private LocalDate issueDate;

	@Column(nullable = false, updatable = false, precision = 12, scale = 2)
	private BigDecimal subtotal;

	@Column(nullable = false, updatable = false, precision = 12, scale = 2)
	private BigDecimal discount;

	@Column(nullable = false, updatable = false, precision = 12, scale = 2)
	private BigDecimal total;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private InvoiceStatus status;

	@Column(name = "voided_reason", length = 300)
	private String voidedReason;

	// Written with the invoice (cascade) and read by a query of their own, so the list never loads them.
	@OneToMany(mappedBy = "invoice", cascade = CascadeType.ALL, orphanRemoval = true)
	@OrderBy("id ASC")
	private List<InvoiceLine> lines = new ArrayList<>();

	protected Invoice() {
	}

	// What one line of the invoice is, before it has an invoice to belong to.
	public record Line(String description, int quantity, BigDecimal unitPrice) {
	}

	// A new invoice for an order (appointment null) or an appointment (order null). The subtotal is the lines added up and the
	// total is the subtotal less the discount: both worked out here, never taken from the request (rule R7). It starts Unpaid
	// (rule R4): only a recorded payment changes that.
	static Invoice issue(String invoiceNo, Customer customer, Order order, Appointment appointment, LocalDate issueDate, List<Line> lines,
			BigDecimal discount) {
		Invoice invoice = new Invoice();
		invoice.invoiceNo = invoiceNo;
		invoice.customer = customer;
		invoice.order = order;
		invoice.appointment = appointment;
		invoice.issueDate = issueDate;
		BigDecimal subtotal = NOTHING;
		for (Line line : lines) {
			InvoiceLine copy = new InvoiceLine(invoice, line.description(), line.quantity(), line.unitPrice());
			invoice.lines.add(copy);
			subtotal = subtotal.add(copy.getLineTotal());
		}
		invoice.subtotal = subtotal;
		invoice.discount = discount.setScale(2);
		invoice.total = subtotal.subtract(invoice.discount);
		invoice.status = InvoiceStatus.UNPAID;
		return invoice;
	}

	// Rule R4 in one place: the status of a live invoice follows from what has been paid and from nothing else. Nothing paid is
	// Unpaid, something but not everything is Partially paid, the whole total is Paid. More than the total, or less than nothing,
	// is not a status but a bug (the service refuses an overpayment before it gets here, and the database refuses a payment of
	// nothing or less).
	static InvoiceStatus statusFor(BigDecimal total, BigDecimal paid) {
		if (paid.signum() < 0 || paid.compareTo(total) > 0) {
			throw new IllegalStateException("Paid " + paid + " cannot be less than nothing or more than the total " + total + ".");
		}
		if (paid.signum() == 0) {
			return InvoiceStatus.UNPAID;
		}
		return paid.compareTo(total) < 0 ? InvoiceStatus.PARTIALLY_PAID : InvoiceStatus.PAID;
	}

	// After a payment is recorded: the status follows the payments' total. Never for a void invoice (it takes no payments).
	void followPayments(BigDecimal paid) {
		if (status == InvoiceStatus.VOID) {
			throw new IllegalStateException("A void invoice has no status to follow.");
		}
		this.status = statusFor(total, paid);
	}

	// Voiding is final: the invoice keeps its number, its lines and its payments, and says why.
	void voidFor(String reason) {
		if (status == InvoiceStatus.VOID) {
			throw new IllegalStateException("That invoice is already void.");
		}
		this.status = InvoiceStatus.VOID;
		this.voidedReason = reason;
	}

	// What is still owed: the total less what has been paid. A void invoice owes nothing, though its payments stay on the record.
	public BigDecimal balance(BigDecimal paid) {
		return status == InvoiceStatus.VOID ? NOTHING : total.subtract(paid);
	}

	public String getInvoiceNo() {
		return invoiceNo;
	}

	public Customer getCustomer() {
		return customer;
	}

	public Order getOrder() {
		return order;
	}

	public Appointment getAppointment() {
		return appointment;
	}

	public LocalDate getIssueDate() {
		return issueDate;
	}

	public BigDecimal getSubtotal() {
		return subtotal;
	}

	public BigDecimal getDiscount() {
		return discount;
	}

	public BigDecimal getTotal() {
		return total;
	}

	public InvoiceStatus getStatus() {
		return status;
	}

	public String getVoidedReason() {
		return voidedReason;
	}

	public List<InvoiceLine> getLines() {
		return lines;
	}

}
