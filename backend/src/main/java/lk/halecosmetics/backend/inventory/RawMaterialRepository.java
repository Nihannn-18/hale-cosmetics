package lk.halecosmetics.backend.inventory;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface RawMaterialRepository extends JpaRepository<RawMaterial, Long> {

	// @EntityGraph says "load the supplier in the same query", so a list of materials is one query however many it holds
	// instead of one more per material (the "N+1" mistake).
	@EntityGraph(attributePaths = "supplier")
	List<RawMaterial> findAll(Sort sort);

	@EntityGraph(attributePaths = "supplier")
	Optional<RawMaterial> findWithSupplierById(Long id);

	Optional<RawMaterial> findByNameIgnoreCase(String name);

	// The low-stock list (A11): switched on and at or below the minimum. The caller passes the order.
	@EntityGraph(attributePaths = "supplier")
	@Query("select m from RawMaterial m where m.active = true and m.currentStock <= m.lowStockThreshold")
	List<RawMaterial> findLowStock(Sort sort);

}
