package lk.halecosmetics.backend.inventory;

import java.math.BigDecimal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.common.NotFoundException;

// The raw material master (A8) and the low-stock list (A11). Nothing here changes the quantity in hand: that is for purchases
// and manual adjustments, which write a stock movement with it.
@Service
@Transactional
public class MaterialService {

	private static final Sort BY_NAME = Sort.by(Sort.Order.asc("name").ignoreCase(), Sort.Order.asc("id"));

	private final RawMaterialRepository materials;
	private final SupplierRepository suppliers;
	private final RawMaterialPurchaseRepository purchases;
	private final StockMovementRepository movements;
	private final StockService stock;

	public MaterialService(RawMaterialRepository materials, SupplierRepository suppliers, RawMaterialPurchaseRepository purchases,
			StockMovementRepository movements, StockService stock) {
		this.materials = materials;
		this.suppliers = suppliers;
		this.purchases = purchases;
		this.movements = movements;
		this.stock = stock;
	}

	@Transactional(readOnly = true)
	public List<MaterialResponse> list() {
		return withLastPurchases(materials.findAll(BY_NAME));
	}

	@Transactional(readOnly = true)
	public List<MaterialResponse> lowStock() {
		return withLastPurchases(materials.findLowStock(BY_NAME));
	}

	@Transactional(readOnly = true)
	public MaterialResponse get(Long id) {
		return MaterialResponse.from(find(id), purchases.findLastPurchaseOf(id).orElse(null));
	}

	// A new material may come with what is already in hand, which is written as the first adjustment in the same transaction, so
	// a material that cannot be made leaves no stock movement behind.
	public MaterialResponse create(MaterialRequest request) {
		requireNameFree(request.name(), null);
		RawMaterial material = saveAndFlush(RawMaterial.create(request.toDetails(), supplierOf(request)));
		BigDecimal opening = request.openingStock();
		if (opening != null && opening.signum() > 0) {
			stock.recordOpeningStock(material, opening);
		}
		return respondWith(material);
	}

	// The unit cannot change once any stock has been recorded: 500 g becoming 500 kg would silently turn every quantity in the
	// history into something else.
	public MaterialResponse update(Long id, MaterialRequest request) {
		RawMaterial material = find(id);
		requireNameFree(request.name(), id);
		if (!material.getUnit().equals(request.unit()) && movements.existsByMaterialId(id)) {
			throw new ConflictException("UNIT_LOCKED", "The unit cannot change once stock has been recorded.");
		}
		material.replaceWith(request.toDetails(), supplierOf(request));
		return respondWith(saveAndFlush(material));
	}

	// One query for every material's last purchase, however many materials there are.
	private List<MaterialResponse> withLastPurchases(List<RawMaterial> found) {
		Map<Long, RawMaterialPurchaseRepository.LastPurchase> last = new HashMap<>();
		purchases.findLastPurchases().forEach(purchase -> last.put(purchase.getMaterialId(), purchase));
		return found.stream().map(material -> MaterialResponse.from(material, last.get(material.getId()))).toList();
	}

	private MaterialResponse respondWith(RawMaterial material) {
		return MaterialResponse.from(material, purchases.findLastPurchaseOf(material.getId()).orElse(null));
	}

	// The unique index on lower(name) is the backstop when two requests with the same name arrive together.
	private RawMaterial saveAndFlush(RawMaterial material) {
		try {
			return materials.saveAndFlush(material);
		}
		catch (DataIntegrityViolationException exception) {
			throw nameTaken();
		}
	}

	private RawMaterial find(Long id) {
		return materials.findWithSupplierById(id).orElseThrow(() -> new NotFoundException("That material does not exist."));
	}

	private Supplier supplierOf(MaterialRequest request) {
		if (request.supplierId() == null) {
			return null;
		}
		return suppliers.findById(request.supplierId())
				.orElseThrow(() -> new InvalidRequestException("supplierId", "That supplier does not exist."));
	}

	private void requireNameFree(String name, Long ownId) {
		materials.findByNameIgnoreCase(name).filter(other -> !other.getId().equals(ownId)).ifPresent(other -> {
			throw nameTaken();
		});
	}

	private static ConflictException nameTaken() {
		return new ConflictException("MATERIAL_EXISTS", "A material with that name already exists.");
	}

}
