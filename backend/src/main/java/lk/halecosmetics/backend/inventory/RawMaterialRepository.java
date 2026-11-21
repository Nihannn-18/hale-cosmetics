package lk.halecosmetics.backend.inventory;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import jakarta.persistence.LockModeType;

public interface RawMaterialRepository extends JpaRepository<RawMaterial, Long> {

	// @EntityGraph says "load the supplier in the same query", so a list of materials is one query however many it holds
	// instead of one more per material (the "N+1" mistake).
	@EntityGraph(attributePaths = "supplier")
	List<RawMaterial> findAll(Sort sort);

	@EntityGraph(attributePaths = "supplier")
	Optional<RawMaterial> findWithSupplierById(Long id);

	Optional<RawMaterial> findByNameIgnoreCase(String name);

	// The material row, locked until the transaction ends ("select ... for update"). Everyone who changes the same material's
	// stock waits here in turn, and each then works from the stock the one before left, so two changes at the same moment can
	// neither lose an update nor take the stock below nothing.
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<RawMaterial> findForUpdateById(Long id);

	// How many materials the low-stock list holds: the same condition, counted (the dashboard's tile).
	@Query("select count(m) from RawMaterial m where m.active = true and m.currentStock <= m.lowStockThreshold")
	long countLowStock();

	// The low-stock list (A11): switched on and at or below the minimum. The caller passes the order.
	@EntityGraph(attributePaths = "supplier")
	@Query("select m from RawMaterial m where m.active = true and m.currentStock <= m.lowStockThreshold")
	List<RawMaterial> findLowStock(Sort sort);

}
