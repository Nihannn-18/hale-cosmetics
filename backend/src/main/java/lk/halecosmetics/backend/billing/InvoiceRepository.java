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
import java.time.LocalDate;
import java.util.List;
import org.springframework.data.repository.query.Param;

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

	// ---- What the owner's overview reads (read-only; the totals are the ones stored on the invoices, rule R7) ----------------------------

	// Sales: the total of the live (not void) invoices raised from `from` up to but not including `to`, month by month, split into the
	// ones raised from an order (products) and the ones raised from an appointment (treatments and consultations). An invoice is a
	// sale, not a payment (R4): what has been paid is read from the payments (PaymentRepository.receivedByMonth). Months with nothing
	// are not rows.
	interface MonthSales {

		String getMonth();

		java.math.BigDecimal getProducts();

		java.math.BigDecimal getTreatments();

	}

	@Query(value = """
			SELECT to_char(i.issue_date, 'YYYY-MM') AS month,
			       COALESCE(SUM(i.total) FILTER (WHERE i.order_id IS NOT NULL), 0) AS products,
			       COALESCE(SUM(i.total) FILTER (WHERE i.appointment_id IS NOT NULL), 0) AS treatments
			FROM invoices i
			WHERE i.status <> 'VOID' AND i.issue_date >= :from AND i.issue_date < :to
			GROUP BY 1 ORDER BY 1""", nativeQuery = true)
	List<MonthSales> salesByMonth(@Param("from") LocalDate from, @Param("to") LocalDate to);

	// Best sellers: what the live invoices of a period sold, by the name copied onto the line (R7), biggest amount first. An order's flat
	// delivery fee is a line of its own on the invoice and is not something she sells, so it is left out.
	interface BestSeller {

		String getName();

		String getKind();

		long getQuantity();

		java.math.BigDecimal getAmount();

	}

	@Query(value = """
			SELECT l.description AS name,
			       CASE WHEN i.order_id IS NOT NULL THEN 'PRODUCT' ELSE 'TREATMENT' END AS kind,
			       SUM(l.quantity) AS quantity, SUM(l.line_total) AS amount
			FROM invoice_lines l JOIN invoices i ON i.id = l.invoice_id
			WHERE i.status <> 'VOID' AND i.issue_date >= :from AND i.issue_date < :to
			  AND NOT (i.order_id IS NOT NULL AND l.description = 'Delivery')
			GROUP BY l.description, 2
			ORDER BY amount DESC, name
			LIMIT :limit""", nativeQuery = true)
	List<BestSeller> bestSellers(@Param("from") LocalDate from, @Param("to") LocalDate to, @Param("limit") int limit);

	// The live invoices that still owe something, the oldest first, with what has been paid on each (summed per invoice first).
	interface UnpaidRow {

		Long getId();

		String getInvoiceNo();

		String getCustomerName();

		LocalDate getIssueDate();

		java.math.BigDecimal getTotal();

		java.math.BigDecimal getPaid();

		String getStatus();

	}

	@Query(value = """
			SELECT i.id AS id, i.invoice_no AS invoiceNo, c.full_name AS customerName, i.issue_date AS issueDate, i.total AS total,
			       COALESCE(p.paid, 0) AS paid, i.status AS status
			FROM invoices i
			JOIN customers c ON c.id = i.customer_id
			LEFT JOIN (SELECT invoice_id, SUM(amount) AS paid FROM payments GROUP BY invoice_id) p ON p.invoice_id = i.id
			WHERE i.status IN ('UNPAID', 'PARTIALLY_PAID')
			ORDER BY i.issue_date, i.id
			LIMIT :limit""", nativeQuery = true)
	List<UnpaidRow> oldestUnpaid(@Param("limit") int limit);

}
