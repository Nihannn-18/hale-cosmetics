package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.ZoneId;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.EntityManager;
import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.common.PageResponse;

// Everything that changes how much of a material is in hand: purchases (A9), manual adjustments and opening stock (A10). Each does
// the same three things in ONE transaction, with the material's row locked first: write the purchase or the reason, write the
// stock movement, and change the quantity in hand. So the quantity in hand is always the sum of the movements, and two changes at
// the same moment cannot lose an update or take the stock below nothing. There is no usage here (rule R5).
@Service
@Transactional
public class StockService {

	static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");

	// The unit cost column holds 10 digits before the point. A cost too large for its quantity is refused up front, with a
	// message, instead of failing as a database error.
	private static final BigDecimal UNIT_COST_LIMIT = new BigDecimal("10000000000");

	private final RawMaterialRepository materials;
	private final SupplierRepository suppliers;
	private final RawMaterialPurchaseRepository purchases;
	private final StockMovementRepository movements;
	private final EntityManager entityManager;

	public StockService(RawMaterialRepository materials, SupplierRepository suppliers, RawMaterialPurchaseRepository purchases,
			StockMovementRepository movements, EntityManager entityManager) {
		this.materials = materials;
		this.suppliers = suppliers;
		this.purchases = purchases;
		this.movements = movements;
		this.entityManager = entityManager;
	}

	public PurchaseResponse recordPurchase(PurchaseRequest request) {
		LocalDate today = LocalDate.now(COLOMBO);
		LocalDate date = request.purchaseDate() != null ? request.purchaseDate() : today;
		if (date.isAfter(today)) {
			throw new InvalidRequestException("purchaseDate", "A purchase cannot be dated in the future.");
		}

		RawMaterial material = lockMaterial(request.materialId());
		if (!material.isActive()) {
			throw new InvalidRequestException("materialId", "That material is switched off.");
		}
		Supplier supplier = request.supplierId() == null ? material.getSupplier()
				: suppliers.findById(request.supplierId())
						.orElseThrow(() -> new InvalidRequestException("supplierId", "That supplier does not exist."));

		BigDecimal quantity = request.quantity().setScale(3);
		BigDecimal total = request.totalCost().setScale(2);
		BigDecimal unitCost = total.divide(quantity, 4, RoundingMode.HALF_UP);
		if (unitCost.compareTo(UNIT_COST_LIMIT) >= 0) {
			throw new InvalidRequestException("totalCost", "That cost is too large for that quantity.");
		}

		RawMaterialPurchase purchase = purchases.saveAndFlush(new RawMaterialPurchase(material, supplier, date, quantity, unitCost, total));
		movements.save(StockMovement.purchase(material, purchase));
		material.applyChange(quantity);
		materials.flush();
		entityManager.refresh(purchase);
		return PurchaseResponse.from(purchase);
	}

	public StockMovementResponse recordAdjustment(AdjustmentRequest request) {
		RawMaterial material = lockMaterial(request.materialId());
		BigDecimal change = request.quantityChange().setScale(3);
		if (change.signum() == 0) {
			throw new InvalidRequestException("quantityChange", "Enter an amount that is not zero.");
		}
		return adjust(material, change, request.reason());
	}

	// Opening stock: the first adjustment of a material that has just been made, so nobody else can be changing it yet.
	void recordOpeningStock(RawMaterial material, BigDecimal quantity) {
		adjust(material, quantity.setScale(3), "Opening stock");
	}

	private StockMovementResponse adjust(RawMaterial material, BigDecimal change, String reason) {
		if (material.getCurrentStock().add(change).signum() < 0) {
			throw new ConflictException("INSUFFICIENT_STOCK",
					"Only " + material.getCurrentStock().toPlainString() + " " + material.getUnit() + " is in hand.");
		}
		StockMovement movement = movements.saveAndFlush(StockMovement.adjustment(material, change, reason));
		material.applyChange(change);
		materials.flush();
		entityManager.refresh(movement);
		return StockMovementResponse.from(movement);
	}

	@Transactional(readOnly = true)
	public PageResponse<PurchaseResponse> purchases(Long materialId, LocalDate from, LocalDate to, int page, int size) {
		if (from != null && to != null && to.isBefore(from)) {
			throw new InvalidRequestException("to", "The end date cannot be before the start date.");
		}
		Specification<RawMaterialPurchase> filter = Specification.unrestricted();
		if (materialId != null) {
			filter = filter.and(PurchaseSpecifications.ofMaterial(materialId));
		}
		if (from != null) {
			filter = filter.and(PurchaseSpecifications.onOrAfter(from));
		}
		if (to != null) {
			filter = filter.and(PurchaseSpecifications.onOrBefore(to));
		}
		Sort newestFirst = Sort.by(Sort.Order.desc("purchaseDate"), Sort.Order.desc("id"));
		Page<RawMaterialPurchase> found = purchases.findAll(filter, PageRequest.of(page, size, newestFirst));
		return PageResponse.from(found.map(PurchaseResponse::from));
	}

	@Transactional(readOnly = true)
	public PageResponse<StockMovementResponse> movements(Long materialId, int page, int size) {
		Specification<StockMovement> filter = materialId == null ? Specification.unrestricted()
				: (movement, query, builder) -> builder.equal(movement.get("material").get("id"), materialId);
		Page<StockMovement> found = movements.findAll(filter, PageRequest.of(page, size, Sort.by(Sort.Order.desc("id"))));
		return PageResponse.from(found.map(StockMovementResponse::from));
	}

	private RawMaterial lockMaterial(Long id) {
		return materials.findForUpdateById(id)
				.orElseThrow(() -> new InvalidRequestException("materialId", "That material does not exist."));
	}

}
