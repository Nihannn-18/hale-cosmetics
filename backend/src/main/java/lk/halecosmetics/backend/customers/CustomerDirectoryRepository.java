package lk.halecosmetics.backend.customers;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.Repository;
import org.springframework.data.repository.query.Param;

import lk.halecosmetics.backend.auth.Customer;

// What the owner's customer directory reads from the customers table. It is a read-only view: the interface extends the bare
// Repository, so it has no save or delete, and only the queries written here can be run. (Customers are made by orders, bookings
// and registration, never from here.)
public interface CustomerDirectoryRepository extends Repository<Customer, Long>, JpaSpecificationExecutor<Customer> {

	Optional<Customer> findById(Long id);

	// How many orders and how many bookings each of these customers has, in one query. Each count is its own subquery, so one kind
	// of row is never multiplied by the other (a join of both would count orders times bookings).
	interface Counts {

		Long getCustomerId();

		Long getOrders();

		Long getBookings();

	}

	@Query("""
			select c.id as customerId,
			       (select count(o) from Order o where o.customer.id = c.id) as orders,
			       (select count(a) from Appointment a where a.customer.id = c.id) as bookings
			from Customer c where c.id in :ids""")
	List<Counts> countsFor(@Param("ids") Collection<Long> ids);

}
