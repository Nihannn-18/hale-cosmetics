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

}
