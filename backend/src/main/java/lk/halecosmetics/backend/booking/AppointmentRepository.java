package lk.halecosmetics.backend.booking;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface AppointmentRepository extends JpaRepository<Appointment, Long>, JpaSpecificationExecutor<Appointment> {

	// The owner's inbox: filters come as a Specification, and each row's customer, service and resource are loaded by the same
	// query, so the name and service on every row do not cost one extra query per appointment.
	@Override
	@EntityGraph(attributePaths = { "customer", "service", "resource" })
	Page<Appointment> findAll(Specification<Appointment> specification, Pageable pageable);

	// One appointment with everything the owner's detail page shows, in one query.
	@EntityGraph(attributePaths = { "customer", "service", "resource" })
	Optional<Appointment> findWithAdminDetailsById(Long id);

	// The appointment row, locked until the transaction ends ("select ... for update"). Whoever else acts on the same
	// appointment waits here and then sees the new status, so two clicks can never both confirm it. No entity graph:
	// PostgreSQL cannot lock the nullable side of a join.
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Appointment> findForUpdateById(Long id);

	// Rule R3: the CONFIRMED appointments on this resource that overlap [start, end), apart from the one being moved. A range
	// does not include its end, so an appointment that ends when another starts does not clash with it.
	@EntityGraph(attributePaths = { "customer", "service" })
	@Query("""
			select a from Appointment a
			where a.resource.id = :resourceId and a.status = :confirmed
			  and a.confirmedStart < :end and a.confirmedEnd > :start and a.id <> :excludingId
			order by a.confirmedStart""")
	List<Appointment> findClashes(@Param("resourceId") Long resourceId, @Param("start") Instant start, @Param("end") Instant end,
			@Param("excludingId") Long excludingId, @Param("confirmed") AppointmentStatus confirmed);

	// The calendar: the CONFIRMED appointments that overlap [from, to), in the order they happen.
	@EntityGraph(attributePaths = { "customer", "service", "resource" })
	@Query("""
			select a from Appointment a
			where a.status = :confirmed and a.confirmedStart < :to and a.confirmedEnd > :from
			order by a.confirmedStart, a.id""")
	List<Appointment> findOnCalendar(@Param("from") Instant from, @Param("to") Instant to, @Param("confirmed") AppointmentStatus confirmed);

	// How many appointments are in one status (the dashboard's "awaiting confirmation" is the REQUESTED ones).
	long countByStatus(AppointmentStatus status);

	// How many CONFIRMED appointments overlap [from, to): the same rule as the calendar, so the dashboard's count for today is the number
	// of entries the calendar shows for today.
	@Query("""
			select count(a) from Appointment a
			where a.status = :confirmed and a.confirmedStart < :to and a.confirmedEnd > :from""")
	long countOnCalendar(@Param("from") Instant from, @Param("to") Instant to, @Param("confirmed") AppointmentStatus confirmed);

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
