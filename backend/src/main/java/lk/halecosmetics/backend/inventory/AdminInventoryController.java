package lk.halecosmetics.backend.inventory;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import jakarta.validation.Valid;

// The owner's suppliers and raw materials. Everything under /api/v1/admin/** needs the OWNER role (see SecurityConfig). Thin
// on purpose: read the request, call the service, build the answer.
@RestController
@RequestMapping("/api/v1/admin")
public class AdminInventoryController {

	private final SupplierService suppliers;
	private final MaterialService materials;

	public AdminInventoryController(SupplierService suppliers, MaterialService materials) {
		this.suppliers = suppliers;
		this.materials = materials;
	}

	// ---- suppliers ----

	@GetMapping("/suppliers")
	List<SupplierResponse> suppliers() {
		return suppliers.list();
	}

	@PostMapping("/suppliers")
	ResponseEntity<SupplierResponse> createSupplier(@Valid @RequestBody SupplierRequest request) {
		SupplierResponse created = suppliers.create(request);
		return ResponseEntity.created(locationOf(created.id())).body(created);
	}

	@PutMapping("/suppliers/{id}")
	SupplierResponse updateSupplier(@PathVariable Long id, @Valid @RequestBody SupplierRequest request) {
		return suppliers.update(id, request);
	}

	// ---- raw materials ----

	@GetMapping("/materials")
	List<MaterialResponse> materials() {
		return materials.list();
	}

	// A fixed path wins over /materials/{id}, so "low-stock" is never read as an id.
	@GetMapping("/materials/low-stock")
	List<MaterialResponse> lowStock() {
		return materials.lowStock();
	}

	@GetMapping("/materials/{id}")
	MaterialResponse material(@PathVariable Long id) {
		return materials.get(id);
	}

	@PostMapping("/materials")
	ResponseEntity<MaterialResponse> createMaterial(@Valid @RequestBody MaterialRequest request) {
		MaterialResponse created = materials.create(request);
		return ResponseEntity.created(locationOf(created.id())).body(created);
	}

	@PutMapping("/materials/{id}")
	MaterialResponse updateMaterial(@PathVariable Long id, @Valid @RequestBody MaterialRequest request) {
		return materials.update(id, request);
	}

	// The address of the thing just made: this request's address plus its id.
	private URI locationOf(Long id) {
		return ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(id).toUri();
	}

}
