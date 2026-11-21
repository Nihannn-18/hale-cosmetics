package lk.halecosmetics.backend.booking;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

import jakarta.persistence.LockModeType;

public interface ResourceRepository extends JpaRepository<Resource, Long> {

	// The resource row, locked until the transaction ends ("select ... for update"). Everyone who books the same resource
	// waits here in turn, and each then checks the diary after the one before has finished, so two owners confirming at the
	// same moment cannot both take the same time (rule R3).
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<Resource> findForUpdateById(Long id);

	Optional<Resource> findByIdAndActiveTrue(Long id);

	List<Resource> findByActiveTrueAndTypeOrderByIdAsc(ResourceType type);

	// Every resource that can be chosen, in the order it was added.
	List<Resource> findByActiveTrueOrderByIdAsc();

}
