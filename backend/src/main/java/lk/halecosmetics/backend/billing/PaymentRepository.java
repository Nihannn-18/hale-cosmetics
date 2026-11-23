package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

	// Oldest payment first; two on the same day come in the order they were recorded.
	List<Payment> findByInvoiceIdOrderByPaidOnAscIdAsc(Long invoiceId);

	// Everything recorded on one invoice, added up in the database (0 when nothing has been).
	@Query("select coalesce(sum(p.amount), 0) from Payment p where p.invoice.id = :invoiceId")
	BigDecimal totalPaid(@Param("invoiceId") Long invoiceId);

	// What has been paid on each of these invoices, added up in the database in one query, whatever number of invoices there are.
	interface PaidAmount {
		Long getInvoiceId();

		BigDecimal getPaid();
	}

	@Query("select p.invoice.id as invoiceId, sum(p.amount) as paid from Payment p where p.invoice.id in :invoiceIds group by p.invoice.id")
	List<PaidAmount> paidOn(@Param("invoiceIds") Collection<Long> invoiceIds);

	// What has been received, month by month, from `from` up to but not including `to`: the payments the owner recorded, by the day they
	// were made, on live invoices (a void invoice's payments stay on its own record and are not counted again, R4).
	interface MonthReceived {

		String getMonth();

		BigDecimal getAmount();

	}

	@Query(value = """
			SELECT to_char(p.paid_on, 'YYYY-MM') AS month, SUM(p.amount) AS amount
			FROM payments p JOIN invoices i ON i.id = p.invoice_id
			WHERE i.status <> 'VOID' AND p.paid_on >= :from AND p.paid_on < :to
			GROUP BY 1 ORDER BY 1""", nativeQuery = true)
	List<MonthReceived> receivedByMonth(@Param("from") java.time.LocalDate from, @Param("to") java.time.LocalDate to);

}
