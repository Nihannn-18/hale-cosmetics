package lk.halecosmetics.backend.booking;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

public interface ConsultationRecordRepository extends JpaRepository<ConsultationRecord, Long> {

	// A customer's records, the most recent first: the order Eligibility.decide wants.
	List<ConsultationRecord> findByCustomerIdOrderByCreatedAtDescIdDesc(Long customerId);

	// The records of several customers at once (a page of the customer list), the most recent first. The caller groups them by
	// customer, and each customer's own records stay in the order Eligibility.decide wants. One query however many customers.
	List<ConsultationRecord> findByCustomerIdInOrderByCreatedAtDescIdDesc(Collection<Long> customerIds);

	Optional<ConsultationRecord> findByAppointmentId(Long appointmentId);

	boolean existsByAppointmentId(Long appointmentId);

	// The record row, locked until the transaction ends, so two revokes at once cannot both succeed.
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<ConsultationRecord> findForUpdateById(Long id);

}
