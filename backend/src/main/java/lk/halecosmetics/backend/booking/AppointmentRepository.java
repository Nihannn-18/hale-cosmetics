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

	// ---- What the owner's overview reads (read-only) ------------------------------------------------------------------------------------

	// An appointment as a row of the "needs you now" lists: who it is for, what it is, and the times that matter.
	interface WaitingAppointment {

		Long getId();

		String getRefNo();

		String getCustomerName();

		String getType();

		String getServiceName();

		Instant getRequestedStart();

		Instant getConfirmedStart();

		Instant getConfirmedEnd();

		Instant getSince();

	}

	// The requests nobody has answered, the longest waiting first.
	@Query(value = """
			SELECT a.id AS id, a.ref_no AS refNo, c.full_name AS customerName, a.type AS type, s.name AS serviceName,
			       a.requested_start AS requestedStart, a.confirmed_start AS confirmedStart, a.confirmed_end AS confirmedEnd,
			       a.created_at AS since
			FROM appointments a
			JOIN customers c ON c.id = a.customer_id
			LEFT JOIN services s ON s.id = a.service_id
			WHERE a.status = 'REQUESTED'
			ORDER BY a.created_at, a.id
			LIMIT :limit""", nativeQuery = true)
	List<WaitingAppointment> oldestRequested(@Param("limit") int limit);

	// The confirmed appointments whose time has passed and that nobody has marked completed, the longest ago first.
	@Query(value = """
			SELECT a.id AS id, a.ref_no AS refNo, c.full_name AS customerName, a.type AS type, s.name AS serviceName,
			       a.requested_start AS requestedStart, a.confirmed_start AS confirmedStart, a.confirmed_end AS confirmedEnd,
			       a.confirmed_end AS since
			FROM appointments a
			JOIN customers c ON c.id = a.customer_id
			LEFT JOIN services s ON s.id = a.service_id
			WHERE a.status = 'CONFIRMED' AND a.confirmed_end < :now
			ORDER BY a.confirmed_end, a.id
			LIMIT :limit""", nativeQuery = true)
	List<WaitingAppointment> oldestPassedConfirmed(@Param("now") Instant now, @Param("limit") int limit);

	@Query("select count(a) from Appointment a where a.status = :confirmed and a.confirmedEnd < :now")
	long countPassedConfirmed(@Param("now") Instant now, @Param("confirmed") AppointmentStatus confirmed);

	// Completed appointments that have no live (not void) invoice, so the sales figures would leave them out.
	@Query(value = """
			SELECT a.id AS id, a.ref_no AS refNo, c.full_name AS customerName, a.type AS type, s.name AS serviceName,
			       a.requested_start AS requestedStart, a.confirmed_start AS confirmedStart, a.confirmed_end AS confirmedEnd,
			       COALESCE(a.confirmed_end, a.updated_at) AS since
			FROM appointments a
			JOIN customers c ON c.id = a.customer_id
			LEFT JOIN services s ON s.id = a.service_id
			WHERE a.status = 'COMPLETED'
			  AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.appointment_id = a.id AND i.status <> 'VOID')
			ORDER BY COALESCE(a.confirmed_end, a.updated_at), a.id
			LIMIT :limit""", nativeQuery = true)
	List<WaitingAppointment> oldestCompletedWithoutInvoice(@Param("limit") int limit);

	@Query(value = """
			SELECT count(*) FROM appointments a
			WHERE a.status = 'COMPLETED'
			  AND NOT EXISTS (SELECT 1 FROM invoices i WHERE i.appointment_id = a.id AND i.status <> 'VOID')""", nativeQuery = true)
	long countCompletedWithoutInvoice();

	// How many appointments were held (confirmed or completed) in each week (Monday to Sunday in Colombo) from `from` up to but not
	// including `to`. Weeks with none are not rows.
	interface WeekCount {

		java.time.LocalDate getWeek();

		long getTotal();

	}

	@Query(value = """
			SELECT CAST(date_trunc('week', a.confirmed_start AT TIME ZONE 'Asia/Colombo') AS date) AS week, count(*) AS total
			FROM appointments a
			WHERE a.status IN ('CONFIRMED', 'COMPLETED') AND a.confirmed_start >= :from AND a.confirmed_start < :to
			GROUP BY 1 ORDER BY 1""", nativeQuery = true)
	List<WeekCount> heldByWeek(@Param("from") Instant from, @Param("to") Instant to);

}
