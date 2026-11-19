package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;
import java.time.LocalDate;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

// A payment the owner recorded against an invoice. It is never edited or removed (a mistake is put right in the open: the invoice
// is voided and replaced, and the payment stays on the record).
@Entity
@Table(name = "payments")
public class Payment extends BaseEntity {

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "invoice_id", nullable = false, updatable = false)
	private Invoice invoice;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, updatable = false, length = 20)
	private PaymentMethod method;

	@Column(nullable = false, updatable = false, precision = 12, scale = 2)
	private BigDecimal amount;

	@Column(name = "paid_on", nullable = false, updatable = false)
	private LocalDate paidOn;

	@Column(updatable = false, length = 100)
	private String reference;

	protected Payment() {
	}

	// A payment the owner records. It is only ever added: nothing edits or deletes it afterwards.
	static Payment record(Invoice invoice, PaymentMethod method, BigDecimal amount, LocalDate paidOn, String reference) {
		Payment payment = new Payment();
		payment.invoice = invoice;
		payment.method = method;
		payment.amount = amount.setScale(2);
		payment.paidOn = paidOn;
		payment.reference = reference;
		return payment;
	}

	public PaymentMethod getMethod() {
		return method;
	}

	public BigDecimal getAmount() {
		return amount;
	}

	public LocalDate getPaidOn() {
		return paidOn;
	}

	public String getReference() {
		return reference;
	}

}
