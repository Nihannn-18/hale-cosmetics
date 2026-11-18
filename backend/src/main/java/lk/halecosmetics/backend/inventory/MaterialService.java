package lk.halecosmetics.backend.inventory;

import java.util.List;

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

	public MaterialService(RawMaterialRepository materials, SupplierRepository suppliers) {
		this.materials = materials;
		this.suppliers = suppliers;
	}

	@Transactional(readOnly = true)
	public List<MaterialResponse> list() {
		return materials.findAll(BY_NAME).stream().map(MaterialResponse::from).toList();
	}

	@Transactional(readOnly = true)
	public List<MaterialResponse> lowStock() {
		return materials.findLowStock(BY_NAME).stream().map(MaterialResponse::from).toList();
	}

	@Transactional(readOnly = true)
	public MaterialResponse get(Long id) {
		return MaterialResponse.from(find(id));
	}

	public MaterialResponse create(MaterialRequest request) {
		requireNameFree(request.name(), null);
		return save(RawMaterial.create(request.toDetails(), supplierOf(request)));
	}

	public MaterialResponse update(Long id, MaterialRequest request) {
		RawMaterial material = find(id);
		requireNameFree(request.name(), id);
		material.replaceWith(request.toDetails(), supplierOf(request));
		return save(material);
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

	// The unique index on lower(name) is the backstop when two requests with the same name arrive together.
	private MaterialResponse save(RawMaterial material) {
		try {
			return MaterialResponse.from(materials.saveAndFlush(material));
		}
		catch (DataIntegrityViolationException exception) {
			throw nameTaken();
		}
	}

	private static ConflictException nameTaken() {
		return new ConflictException("MATERIAL_EXISTS", "A material with that name already exists.");
	}

}
