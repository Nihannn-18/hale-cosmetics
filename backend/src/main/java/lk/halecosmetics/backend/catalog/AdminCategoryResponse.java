package lk.halecosmetics.backend.catalog;

public record AdminCategoryResponse(Long id, String name, int sortOrder) {

	static AdminCategoryResponse from(Category category) {
		return new AdminCategoryResponse(category.getId(), category.getName(), category.getSortOrder());
	}

}
