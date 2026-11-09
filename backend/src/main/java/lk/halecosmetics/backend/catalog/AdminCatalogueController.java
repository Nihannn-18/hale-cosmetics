package lk.halecosmetics.backend.catalog;

import java.net.URI;
import java.util.List;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lk.halecosmetics.backend.common.PageResponse;

// The owner's catalogue endpoints. Everything under /api/v1/admin/** needs the OWNER role (see SecurityConfig).
// Thin on purpose: read the request, call CatalogueAdminService, build the answer.
@RestController
@RequestMapping("/api/v1/admin")
public class AdminCatalogueController {

	private final CatalogueAdminService catalogue;

	public AdminCatalogueController(CatalogueAdminService catalogue) {
		this.catalogue = catalogue;
	}

	// ---- products ----

	@GetMapping("/products")
	PageResponse<AdminProductResponse> products(
			@RequestParam(required = false) Boolean active,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return catalogue.listProducts(active, page, size);
	}

	@GetMapping("/products/{id}")
	AdminProductResponse product(@PathVariable Long id) {
		return catalogue.getProduct(id);
	}

	@PostMapping("/products")
	ResponseEntity<AdminProductResponse> createProduct(@Valid @RequestBody ProductRequest request) {
		AdminProductResponse created = catalogue.createProduct(request);
		return ResponseEntity.created(locationOf(created.id())).body(created);
	}

	@PutMapping("/products/{id}")
	AdminProductResponse replaceProduct(@PathVariable Long id, @Valid @RequestBody ProductRequest request) {
		return catalogue.replaceProduct(id, request);
	}

	@PatchMapping("/products/{id}")
	AdminProductResponse patchProduct(@PathVariable Long id, @RequestBody ProductPatch patch) {
		return catalogue.patchProduct(id, patch);
	}

	// multipart/form-data: a file part and a text field with its alt text.
	@PostMapping("/products/{id}/image")
	ImageResponse uploadImage(@PathVariable Long id, @RequestParam("file") MultipartFile file,
			@RequestParam("alt") @NotBlank @Size(max = 200) String alt) {
		return catalogue.replaceImage(id, file, alt);
	}

	// ---- services ----

	@GetMapping("/services")
	List<AdminServiceResponse> services() {
		return catalogue.listServices();
	}

	@GetMapping("/services/{id}")
	AdminServiceResponse service(@PathVariable Long id) {
		return catalogue.getService(id);
	}

	@PostMapping("/services")
	ResponseEntity<AdminServiceResponse> createService(@Valid @RequestBody ServiceRequest request) {
		AdminServiceResponse created = catalogue.createService(request);
		return ResponseEntity.created(locationOf(created.id())).body(created);
	}

	@PutMapping("/services/{id}")
	AdminServiceResponse replaceService(@PathVariable Long id, @Valid @RequestBody ServiceRequest request) {
		return catalogue.replaceService(id, request);
	}

	@PatchMapping("/services/{id}")
	AdminServiceResponse patchService(@PathVariable Long id, @RequestBody ServicePatch patch) {
		return catalogue.patchService(id, patch);
	}

	// ---- categories ----

	@GetMapping("/categories")
	List<AdminCategoryResponse> categories() {
		return catalogue.listCategories();
	}

	@PostMapping("/categories")
	ResponseEntity<AdminCategoryResponse> createCategory(@Valid @RequestBody CategoryRequest request) {
		AdminCategoryResponse created = catalogue.createCategory(request);
		return ResponseEntity.created(locationOf(created.id())).body(created);
	}

	@PutMapping("/categories/{id}")
	AdminCategoryResponse updateCategory(@PathVariable Long id, @Valid @RequestBody CategoryRequest request) {
		return catalogue.updateCategory(id, request);
	}

	// The address of the thing just made: this request's address plus its id.
	private URI locationOf(Long id) {
		return ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(id).toUri();
	}

}
