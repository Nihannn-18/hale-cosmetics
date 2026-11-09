package lk.halecosmetics.backend.catalog;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.List;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.common.NotFoundException;
import lk.halecosmetics.backend.common.PageResponse;

// The owner's side of the catalogue: products, services, categories and product photos. Products are never
// deleted, only switched off, so old orders and invoices can always point at them.
@Service
@Transactional
public class CatalogueAdminService {

	private static final long MAX_IMAGE_BYTES = 5L * 1024 * 1024;

	private final ProductRepository products;
	private final CategoryRepository categories;
	private final AestheticServiceRepository services;
	private final ImageStorage images;

	public CatalogueAdminService(ProductRepository products, CategoryRepository categories,
			AestheticServiceRepository services, ImageStorage images) {
		this.products = products;
		this.categories = categories;
		this.services = services;
		this.images = images;
	}

	// ---- products ----

	@Transactional(readOnly = true)
	public PageResponse<AdminProductResponse> listProducts(Boolean active, int page, int size) {
		Specification<Product> specification = active == null ? Specification.unrestricted()
				: ProductSpecifications.activeIs(active);
		Sort order = Sort.by(Sort.Order.asc("category.sortOrder"), Sort.Order.asc("id"));
		Page<Product> found = products.findAll(specification, PageRequest.of(page, size, order));
		return PageResponse.from(found.map(AdminProductResponse::from));
	}

	@Transactional(readOnly = true)
	public AdminProductResponse getProduct(Long id) {
		return AdminProductResponse.from(findProduct(id));
	}

	public AdminProductResponse createProduct(ProductRequest request) {
		Product product = Product.create(findCategory(request.categoryId()), request.toDetails());
		return AdminProductResponse.from(products.saveAndFlush(product));
	}

	public AdminProductResponse replaceProduct(Long id, ProductRequest request) {
		Product product = findProduct(id);
		product.replaceWith(findCategory(request.categoryId()), request.toDetails());
		return AdminProductResponse.from(products.saveAndFlush(product));
	}

	public AdminProductResponse patchProduct(Long id, ProductPatch patch) {
		if (patch.active() == null && patch.inStock() == null) {
			throw new InvalidRequestException("active", "Send active, inStock or both.");
		}
		Product product = findProduct(id);
		if (patch.active() != null) {
			product.setActive(patch.active());
		}
		if (patch.inStock() != null) {
			product.setInStock(patch.inStock());
		}
		return AdminProductResponse.from(products.saveAndFlush(product));
	}

	// Checks the file, saves it, points the product at it, and only then removes the product's old photo, so a
	// failed upload never leaves a product without its previous photo.
	public ImageResponse replaceImage(Long productId, MultipartFile file, String alt) {
		Product product = findProduct(productId);
		byte[] content = readImage(file);
		ImageType type = ImageType.detect(content)
				.orElseThrow(() -> new InvalidRequestException("file", "Use a JPG, PNG or WebP image."));

		String previous = product.getImageUrl();
		String url = images.store(content, type.extension());
		product.setImage(url, alt.trim());
		products.saveAndFlush(product);
		images.delete(previous);
		return new ImageResponse(url, product.getImageAlt());
	}

	private byte[] readImage(MultipartFile file) {
		if (file.isEmpty()) {
			throw new InvalidRequestException("file", "Choose an image file.");
		}
		if (file.getSize() > MAX_IMAGE_BYTES) {
			throw new InvalidRequestException("file", "The image must be 5 MB or smaller.");
		}
		try {
			return file.getBytes();
		}
		catch (IOException exception) {
			throw new UncheckedIOException(exception);
		}
	}

	// ---- services ----

	@Transactional(readOnly = true)
	public List<AdminServiceResponse> listServices() {
		return services.findAllByOrderByIdAsc().stream().map(AdminServiceResponse::from).toList();
	}

	@Transactional(readOnly = true)
	public AdminServiceResponse getService(Long id) {
		return AdminServiceResponse.from(findService(id));
	}

	public AdminServiceResponse createService(ServiceRequest request) {
		return AdminServiceResponse.from(services.saveAndFlush(AestheticService.create(request.toDetails())));
	}

	public AdminServiceResponse replaceService(Long id, ServiceRequest request) {
		AestheticService service = findService(id);
		service.replaceWith(request.toDetails());
		return AdminServiceResponse.from(services.saveAndFlush(service));
	}

	public AdminServiceResponse patchService(Long id, ServicePatch patch) {
		if (patch.active() == null) {
			throw new InvalidRequestException("active", "Send active.");
		}
		AestheticService service = findService(id);
		service.setActive(patch.active());
		return AdminServiceResponse.from(services.saveAndFlush(service));
	}

	// ---- categories ----

	@Transactional(readOnly = true)
	public List<AdminCategoryResponse> listCategories() {
		return categories.findAllByOrderBySortOrderAscIdAsc().stream().map(AdminCategoryResponse::from).toList();
	}

	public AdminCategoryResponse createCategory(CategoryRequest request) {
		if (categories.findByNameIgnoreCase(request.name()).isPresent()) {
			throw nameTaken();
		}
		List<Category> existing = categories.findAllByOrderBySortOrderAscIdAsc();
		int last = existing.isEmpty() ? 0 : existing.get(existing.size() - 1).getSortOrder();
		int sortOrder = request.sortOrder() != null ? request.sortOrder() : last + 1;
		return saveCategory(new Category(request.name(), sortOrder));
	}

	public AdminCategoryResponse updateCategory(Long id, CategoryRequest request) {
		Category category = categories.findById(id)
				.orElseThrow(() -> new NotFoundException("That category does not exist."));
		categories.findByNameIgnoreCase(request.name()).filter(other -> !other.getId().equals(id)).ifPresent(other -> {
			throw nameTaken();
		});
		category.changeTo(request.name(), request.sortOrder() != null ? request.sortOrder() : category.getSortOrder());
		return saveCategory(category);
	}

	// The database's unique index on the name settles two people adding the same category at once.
	private AdminCategoryResponse saveCategory(Category category) {
		try {
			return AdminCategoryResponse.from(categories.saveAndFlush(category));
		}
		catch (DataIntegrityViolationException exception) {
			throw nameTaken();
		}
	}

	private ConflictException nameTaken() {
		return new ConflictException("CATEGORY_EXISTS", "There is already a category with that name.");
	}

	// ---- lookups ----

	private Product findProduct(Long id) {
		return products.findWithCategoryById(id).orElseThrow(() -> new NotFoundException("That product does not exist."));
	}

	private AestheticService findService(Long id) {
		return services.findById(id).orElseThrow(() -> new NotFoundException("That service does not exist."));
	}

	private Category findCategory(Long id) {
		return categories.findById(id).orElseThrow(() -> new InvalidRequestException("categoryId", "That category does not exist."));
	}

}
