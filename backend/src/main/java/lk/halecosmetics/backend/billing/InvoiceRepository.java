package lk.halecosmetics.backend.billing;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import jakarta.persistence.LockModeType;

public interface InvoiceRepository extends JpaRepository<Invoice, Long>, JpaSpecificationExecutor<Invoice> {

	// The owner's history: filters come as a Specification, and each invoice's customer and source are loaded by the same query,
	// so the name and the reference on every row do not cost one extra query per invoice.
	@Override
	@EntityGraph(attributePaths = { "customer", "order", "appointment" })
	Page<Invoice> findAll(Specification<Invoice> specification, Pageable pageable);

	// One invoice with its customer and source in one query. Its lines and payments are read by queries of their own.
	@EntityGraph(attributePaths = { "customer", "order", "appointment" })
	Optional<Invoice> findWithSourceById(Long id);

	// The invoice row, locked until the transaction ends ("select ... for update"). Whoever else records a payment on, or voids, the
	// same invoice waits here and then sees what the first one did, so two payments can never both pass the balance check and a
	// payment can never land on an invoice that has just been voided. No entity graph: PostgreSQL cannot lock the nullable side of a join.
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Invoice> findForUpdateById(Long id);

	// The live (not void) invoice for an order or an appointment, if there is one: only one can exist at a time.
	Optional<Invoice> findFirstByOrderIdAndStatusNot(Long orderId, InvoiceStatus status);

	Optional<Invoice> findFirstByAppointmentIdAndStatusNot(Long appointmentId, InvoiceStatus status);

	// The next number from the database sequence invoice_no_seq. The database hands each number out once, even when two invoices
	// are made at the same moment, and never takes one back. That is why invoice numbers are unique and never reused.
	// What the dashboard shows of unpaid invoices: how many live invoices still owe something (Unpaid or Partially paid, never Void or
	// Paid) and how much they owe in all, in one query. A payment is summed per invoice first, so an invoice with many payments is
	// still counted once and its payments are never added to another's.
	interface Outstanding {

		long getCount();

		java.math.BigDecimal getAmount();

	}

	@Query(value = """
			SELECT count(*) AS count, COALESCE(SUM(i.total - COALESCE(p.paid, 0)), 0) AS amount
			FROM invoices i
			LEFT JOIN (SELECT invoice_id, SUM(amount) AS paid FROM payments GROUP BY invoice_id) p ON p.invoice_id = i.id
			WHERE i.status IN ('UNPAID', 'PARTIALLY_PAID')""", nativeQuery = true)
	Outstanding outstanding();

	@Query(value = "SELECT nextval('invoice_no_seq')", nativeQuery = true)
	long nextInvoiceNumber();

}
