package lk.halecosmetics.backend.booking;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

public interface ConsultationRecordRepository extends JpaRepository<ConsultationRecord, Long> {

	// A customer's records, the most recent first: the order Eligibility.decide wants.
	List<ConsultationRecord> findByCustomerIdOrderByCreatedAtDescIdDesc(Long customerId);

	Optional<ConsultationRecord> findByAppointmentId(Long appointmentId);

	boolean existsByAppointmentId(Long appointmentId);

	// The record row, locked until the transaction ends, so two revokes at once cannot both succeed.
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<ConsultationRecord> findForUpdateById(Long id);

}
