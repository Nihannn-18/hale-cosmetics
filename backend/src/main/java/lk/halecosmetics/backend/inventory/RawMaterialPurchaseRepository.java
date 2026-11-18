package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RawMaterialPurchaseRepository
		extends JpaRepository<RawMaterialPurchase, Long>, JpaSpecificationExecutor<RawMaterialPurchase> {

	// The material and the supplier come in the same query, so a page of purchases is one query (plus the count).
	@Override
	@EntityGraph(attributePaths = { "material", "supplier" })
	Page<RawMaterialPurchase> findAll(Specification<RawMaterialPurchase> specification, Pageable pageable);

	// What the materials list shows as "Unit cost" and "Last purchase": for each material, its most recent purchase (the latest
	// date, then the latest entry). DISTINCT ON is PostgreSQL's way of keeping the first row of each group, so this is one
	// query however many materials there are.
	interface LastPurchase {
		Long getMaterialId();

		LocalDate getPurchaseDate();

		BigDecimal getUnitCost();
	}

	@Query(nativeQuery = true, value = """
			SELECT DISTINCT ON (material_id) material_id AS materialId, purchase_date AS purchaseDate, unit_cost AS unitCost
			FROM raw_material_purchases
			ORDER BY material_id, purchase_date DESC, id DESC""")
	List<LastPurchase> findLastPurchases();

	@Query(nativeQuery = true, value = """
			SELECT material_id AS materialId, purchase_date AS purchaseDate, unit_cost AS unitCost
			FROM raw_material_purchases WHERE material_id = :materialId
			ORDER BY purchase_date DESC, id DESC LIMIT 1""")
	Optional<LastPurchase> findLastPurchaseOf(@Param("materialId") Long materialId);

}
