package lk.halecosmetics.backend.orders;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface OrderRepository extends JpaRepository<Order, Long> {

	// The next number from the database sequence order_no_seq. The database hands each number out once, even when
	// two customers order at the same moment, and never takes one back. That is why order numbers are unique.
	@Query(value = "SELECT nextval('order_no_seq')", nativeQuery = true)
	long nextOrderNumber();

}
