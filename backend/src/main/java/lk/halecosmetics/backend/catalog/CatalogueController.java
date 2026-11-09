package lk.halecosmetics.backend.catalog;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lk.halecosmetics.backend.common.PageResponse;

// Public, read-only catalogue endpoints. The controller only reads the request and hands over to the service.
@RestController
@RequestMapping("/api/v1")
public class CatalogueController {

	private final CatalogueService catalogue;

	public CatalogueController(CatalogueService catalogue) {
		this.catalogue = catalogue;
	}

	@GetMapping("/products")
	PageResponse<ProductResponse> products(
			@RequestParam(required = false) Long category,
			@RequestParam(required = false) String q,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
			@RequestParam(required = false) String sort) {
		return catalogue.listProducts(category, q, page, size, sort);
	}

	@GetMapping("/products/{id}")
	ProductResponse product(@PathVariable Long id) {
		return catalogue.getProduct(id);
	}

	@GetMapping("/categories")
	List<CategoryResponse> categories() {
		return catalogue.listCategories();
	}

	@GetMapping("/services")
	List<ServiceResponse> services(@RequestParam(required = false) ServiceKind kind) {
		return catalogue.listServices(kind);
	}

	@GetMapping("/services/{id}")
	ServiceResponse service(@PathVariable Long id) {
		return catalogue.getService(id);
	}

}
