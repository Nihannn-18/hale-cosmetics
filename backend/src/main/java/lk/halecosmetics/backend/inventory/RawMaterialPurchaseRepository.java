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

	// The monthly report (R5: it adds up purchases, nothing else). One row per material bought in the month or in the month before
	// it. FILTER (WHERE ...) lets one pass over the purchases add up each month separately, so the whole table is one query however
	// many materials there are. A purchase date is a plain date (Colombo's calendar day), so a month is simply a range of dates.
	interface MonthLine {
		Long getMaterialId();

		String getMaterial();

		String getUnit();

		BigDecimal getQuantity();

		BigDecimal getTotalCost();

		BigDecimal getPreviousTotalCost();
	}

	@Query(nativeQuery = true, value = """
			SELECT p.material_id AS materialId, m.name AS material, m.unit AS unit,
			       COALESCE(SUM(p.quantity) FILTER (WHERE p.purchase_date >= :from), 0) AS quantity,
			       COALESCE(SUM(p.total_cost) FILTER (WHERE p.purchase_date >= :from), 0) AS totalCost,
			       COALESCE(SUM(p.total_cost) FILTER (WHERE p.purchase_date < :from), 0) AS previousTotalCost
			FROM raw_material_purchases p JOIN raw_materials m ON m.id = p.material_id
			WHERE p.purchase_date >= :previousFrom AND p.purchase_date < :to
			GROUP BY p.material_id, m.name, m.unit
			ORDER BY lower(m.name), p.material_id""")
	List<MonthLine> findMonthLines(@Param("previousFrom") LocalDate previousFrom, @Param("from") LocalDate from, @Param("to") LocalDate to);

	// What was spent in each month that had any purchase in a range of dates (`to` not included), for the comparison.
	interface MonthTotal {
		String getYearMonth();

		BigDecimal getTotal();
	}

	@Query(nativeQuery = true, value = """
			SELECT to_char(purchase_date, 'YYYY-MM') AS yearMonth, SUM(total_cost) AS total
			FROM raw_material_purchases
			WHERE purchase_date >= :from AND purchase_date < :to
			GROUP BY to_char(purchase_date, 'YYYY-MM')""")
	List<MonthTotal> findMonthTotals(@Param("from") LocalDate from, @Param("to") LocalDate to);

}
