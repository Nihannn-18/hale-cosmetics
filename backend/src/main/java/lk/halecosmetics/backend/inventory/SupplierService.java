package lk.halecosmetics.backend.inventory;

import java.util.List;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.NotFoundException;

// The owner's suppliers. A name may be used once, in any case.
@Service
@Transactional
public class SupplierService {

	private final SupplierRepository suppliers;

	public SupplierService(SupplierRepository suppliers) {
		this.suppliers = suppliers;
	}

	@Transactional(readOnly = true)
	public List<SupplierResponse> list() {
		return suppliers.findAll(Sort.by(Sort.Order.asc("name").ignoreCase(), Sort.Order.asc("id"))).stream()
				.map(SupplierResponse::from).toList();
	}

	public SupplierResponse create(SupplierRequest request) {
		if (suppliers.findByNameIgnoreCase(request.name()).isPresent()) {
			throw nameTaken();
		}
		return save(new Supplier(request.name(), request.phone()));
	}

	public SupplierResponse update(Long id, SupplierRequest request) {
		Supplier supplier = suppliers.findById(id).orElseThrow(() -> new NotFoundException("That supplier does not exist."));
		suppliers.findByNameIgnoreCase(request.name()).filter(other -> !other.getId().equals(id)).ifPresent(other -> {
			throw nameTaken();
		});
		supplier.changeTo(request.name(), request.phone());
		return save(supplier);
	}

	// The unique index on lower(name) is the backstop when two requests with the same name arrive together.
	private SupplierResponse save(Supplier supplier) {
		try {
			return SupplierResponse.from(suppliers.saveAndFlush(supplier));
		}
		catch (DataIntegrityViolationException exception) {
			throw nameTaken();
		}
	}

	private static ConflictException nameTaken() {
		return new ConflictException("SUPPLIER_EXISTS", "A supplier with that name already exists.");
	}

}
