package lk.halecosmetics.backend.booking;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {

	// An appointment with its customer and service loaded by the same query. Without the entity graph each of them
	// would be a separate query later (and a failure outside the transaction).
	@EntityGraph(attributePaths = { "customer", "service" })
	Optional<Appointment> findWithDetailsByRefNo(String refNo);

	// One page of a customer's appointments. The service comes with the page in the same query, so a history of any
	// length costs the same number of queries. The caller chooses the sort.
	@EntityGraph(attributePaths = "service")
	Page<Appointment> findByCustomerId(Long customerId, Pageable pageable);

	// The next number from the database sequence appointment_ref_seq. The database hands each number out once, even when
	// two customers ask at the same moment, and never takes one back. That is why reference numbers are unique.
	@Query(value = "SELECT nextval('appointment_ref_seq')", nativeQuery = true)
	long nextRefNumber();

}
