package lk.halecosmetics.backend.orders;

import java.util.Optional;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import java.util.List;
import org.springframework.data.repository.query.Param;

public interface OrderRepository extends JpaRepository<Order, Long>, JpaSpecificationExecutor<Order> {

	// How many orders are in one status (the dashboard's "awaiting confirmation" is the PLACED ones).
	long countByStatus(OrderStatus status);

	// The owner's list: filters come as a Specification, and each order's customer is loaded by the same query, so the
	// name and phone on every row do not cost one extra query per order.
	@Override
	@EntityGraph(attributePaths = "customer")
	Page<Order> findAll(Specification<Order> specification, Pageable pageable);

	// An order with its customer and lines in one query, for the owner's detail page.
	@EntityGraph(attributePaths = { "customer", "items" })
	Optional<Order> findWithItemsById(Long id);

	// The order row, locked until the transaction ends ("select ... for update"). Whoever else asks for the same
	// order's lock waits here and then sees the new status, so two owners (or two clicks) can never both move one order
	// from the same starting status. No entity graph: PostgreSQL cannot lock the nullable side of a join.
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Order> findForUpdateById(Long id);

	// An order with its customer and its lines loaded by the same query. Without the entity graph each of them would
	// be a separate query later (and a failure outside the transaction), so the response can be built from one query.
	@EntityGraph(attributePaths = { "customer", "items" })
	Optional<Order> findWithItemsByOrderNo(String orderNo);

	// The same, but only when the order belongs to that customer: someone else's order is simply not found.
	@EntityGraph(attributePaths = { "customer", "items" })
	Optional<Order> findWithItemsByOrderNoAndCustomerId(String orderNo, Long customerId);

	// One page of a customer's orders. The caller chooses the sort. The lines are not loaded: the history shows
	// summaries only, so it costs the same number of queries however many orders or lines there are.
	Page<Order> findByCustomerId(Long customerId, Pageable pageable);

	// The next number from the database sequence order_no_seq. The database hands each number out once, even when
	// two customers order at the same moment, and never takes one back. That is why order numbers are unique.
	@Query(value = "SELECT nextval('order_no_seq')", nativeQuery = true)
	long nextOrderNumber();

	// ---- What the owner's overview reads (read-only) ------------------------------------------------------------------------------------

	// An order as a row of the "needs you now" lists: who it is for, what it comes to, and since when it has been in this step.
	interface WaitingOrder {

		Long getId();

		String getOrderNo();

		String getCustomerName();

		java.math.BigDecimal getTotal();

		String getFulfilment();

		String getStatus();

		java.time.Instant getSince();

	}

	// The orders in one status, the longest waiting first (placed, for a new order).
	@Query(value = """
			SELECT o.id AS id, o.order_no AS orderNo, c.full_name AS customerName, o.total AS total, o.fulfilment_type AS fulfilment,
			       o.status AS status, o.created_at AS since
			FROM orders o JOIN customers c ON c.id = o.customer_id
			WHERE o.status = :status
			ORDER BY o.created_at, o.id
			LIMIT :limit""", nativeQuery = true)
	List<WaitingOrder> oldestWithStatus(@Param("status") String status, @Param("limit") int limit);

	// The orders that are Ready or Dispatched and not yet Completed, the longest in that step first.
	@Query(value = """
			SELECT o.id AS id, o.order_no AS orderNo, c.full_name AS customerName, o.total AS total, o.fulfilment_type AS fulfilment,
			       o.status AS status, COALESCE(o.ready_at, o.dispatched_at, o.created_at) AS since
			FROM orders o JOIN customers c ON c.id = o.customer_id
			WHERE o.status IN ('READY', 'DISPATCHED')
			ORDER BY COALESCE(o.ready_at, o.dispatched_at, o.created_at), o.id
			LIMIT :limit""", nativeQuery = true)
	List<WaitingOrder> oldestInProgress(@Param("limit") int limit);

	@Query(value = "SELECT count(*) FROM orders WHERE status IN ('READY', 'DISPATCHED')", nativeQuery = true)
	long countInProgress();

	// Completed orders that have no live (not void) invoice, so the sales figures would leave them out.
	@Query(value = """
			SELECT o.id AS id, o.order_no AS orderNo, c.full_name AS customerName, o.total AS total, o.fulfilment_type AS fulfilment,
			       o.status AS status, COALESCE(o.completed_at, o.updated_at) AS since
			FROM orders o JOIN customers c ON c.id = o.customer_id
			WHERE o.status = 'COMPLETED'
			  AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.order_id = o.id AND i.status <> 'VOID')
			ORDER BY COALESCE(o.completed_at, o.updated_at), o.id
			LIMIT :limit""", nativeQuery = true)
	List<WaitingOrder> oldestCompletedWithoutInvoice(@Param("limit") int limit);

	@Query(value = """
			SELECT count(*) FROM orders o
			WHERE o.status = 'COMPLETED'
			  AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.order_id = o.id AND i.status <> 'VOID')""", nativeQuery = true)
	long countCompletedWithoutInvoice();

	// How many orders were placed in each week (Monday to Sunday in Colombo) from `from` up to but not including `to`; cancelled orders
	// are not counted. Weeks with none are not rows.
	interface WeekCount {

		java.time.LocalDate getWeek();

		long getTotal();

	}

	@Query(value = """
			SELECT CAST(date_trunc('week', o.created_at AT TIME ZONE 'Asia/Colombo') AS date) AS week, count(*) AS total
			FROM orders o
			WHERE o.status <> 'CANCELLED' AND o.created_at >= :from AND o.created_at < :to
			GROUP BY 1 ORDER BY 1""", nativeQuery = true)
	List<WeekCount> placedByWeek(@Param("from") java.time.Instant from, @Param("to") java.time.Instant to);

	// Where the orders stand: every order that is still open (Placed, Confirmed, Ready, Dispatched), and the ones finished (Completed or
	// Cancelled) since `since`, counted by status.
	interface StatusCount {

		String getStatus();

		long getTotal();

	}

	@Query(value = """
			SELECT o.status AS status, count(*) AS total
			FROM orders o
			WHERE o.status IN ('PLACED', 'CONFIRMED', 'READY', 'DISPATCHED')
			   OR COALESCE(o.completed_at, o.cancelled_at, o.created_at) >= :since
			GROUP BY o.status""", nativeQuery = true)
	List<StatusCount> countByStatusSince(@Param("since") java.time.Instant since);

}
