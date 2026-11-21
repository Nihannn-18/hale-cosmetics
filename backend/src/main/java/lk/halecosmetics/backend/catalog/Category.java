package lk.halecosmetics.backend.catalog;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

@Entity
@Table(name = "product_categories")
public class Category extends BaseEntity {

	@Column(nullable = false, length = 100)
	private String name;

	@Column(name = "sort_order", nullable = false)
	private int sortOrder;

	protected Category() {
		// JPA needs a no-argument constructor
	}

	public Category(String name, int sortOrder) {
		this.name = name;
		this.sortOrder = sortOrder;
	}

	public void changeTo(String name, int sortOrder) {
		this.name = name;
		this.sortOrder = sortOrder;
	}

	public String getName() {
		return name;
	}

	public int getSortOrder() {
		return sortOrder;
	}

}
