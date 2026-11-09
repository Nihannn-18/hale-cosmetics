package lk.halecosmetics.backend.catalog;

import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.common.NotFoundException;
import lk.halecosmetics.backend.common.PageResponse;

// Read-only catalogue rules: customers only ever see active products and services.
@Service
@Transactional(readOnly = true)
public class CatalogueService {

	private static final Map<String, String> SORTABLE_FIELDS = Map.of("name", "name", "price", "price");

	private final ProductRepository products;
	private final CategoryRepository categories;
	private final AestheticServiceRepository services;

	public CatalogueService(ProductRepository products, CategoryRepository categories,
			AestheticServiceRepository services) {
		this.products = products;
		this.categories = categories;
		this.services = services;
	}

	public PageResponse<ProductResponse> listProducts(Long categoryId, String text, int page, int size, String sort) {
		Specification<Product> specification = ProductSpecifications.active();
		if (categoryId != null) {
			specification = specification.and(ProductSpecifications.inCategory(categoryId));
		}
		if (text != null && !text.isBlank()) {
			specification = specification.and(ProductSpecifications.nameContains(text.trim()));
		}

		Page<Product> result = products.findAll(specification, PageRequest.of(page, size, toSort(sort)));
		return PageResponse.from(result.map(ProductResponse::from));
	}

	public ProductResponse getProduct(Long id) {
		return products.findByIdAndActiveTrue(id)
				.map(ProductResponse::from)
				.orElseThrow(() -> new NotFoundException("That product does not exist."));
	}

	public List<CategoryResponse> listCategories() {
		return categories.findAllByOrderBySortOrderAscIdAsc().stream().map(CategoryResponse::from).toList();
	}

	public List<ServiceResponse> listServices(ServiceKind kind) {
		List<AestheticService> found = (kind == null)
				? services.findByActiveTrueOrderByIdAsc()
				: services.findByActiveTrueAndKindOrderByIdAsc(kind);
		return found.stream().map(ServiceResponse::from).toList();
	}

	public ServiceResponse getService(Long id) {
		return services.findByIdAndActiveTrue(id)
				.map(ServiceResponse::from)
				.orElseThrow(() -> new NotFoundException("That service does not exist."));
	}

	// Default order: category order, then id (so "All" starts with the serums). Clients may sort
	// by name or price only, which keeps arbitrary column names out of the query.
	private Sort toSort(String sort) {
		if (sort == null || sort.isBlank()) {
			return Sort.by(Sort.Order.asc("category.sortOrder"), Sort.Order.asc("id"));
		}

		String[] parts = sort.split(",");
		String field = SORTABLE_FIELDS.get(parts[0]);
		boolean validDirection = parts.length == 1
				|| (parts.length == 2 && (parts[1].equalsIgnoreCase("asc") || parts[1].equalsIgnoreCase("desc")));
		if (field == null || !validDirection) {
			throw new InvalidRequestException("sort", "must be name or price, optionally followed by ,asc or ,desc");
		}

		Sort.Direction direction = (parts.length == 2 && parts[1].equalsIgnoreCase("desc"))
				? Sort.Direction.DESC
				: Sort.Direction.ASC;
		return Sort.by(new Sort.Order(direction, field), Sort.Order.asc("id"));
	}

}
