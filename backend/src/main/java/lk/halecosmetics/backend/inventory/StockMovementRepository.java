package lk.halecosmetics.backend.inventory;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface StockMovementRepository extends JpaRepository<StockMovement, Long>, JpaSpecificationExecutor<StockMovement> {

	@Override
	@EntityGraph(attributePaths = "material")
	Page<StockMovement> findAll(Specification<StockMovement> specification, Pageable pageable);

	boolean existsByMaterialId(Long materialId);

}
