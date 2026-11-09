package lk.halecosmetics.backend.catalog;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

@Entity
@Table(name = "products")
public class Product extends BaseEntity {

	@ManyToOne(fetch = FetchType.LAZY, optional = false)
	@JoinColumn(name = "category_id", nullable = false)
	private Category category;

	@Column(nullable = false, length = 150)
	private String name;

	@Column(columnDefinition = "text")
	private String description;

	@Column(name = "how_to_use", columnDefinition = "text")
	private String howToUse;

	@Column(name = "size_label", length = 50)
	private String sizeLabel;

	@Enumerated(EnumType.STRING)
	@Column(name = "packaging_type", nullable = false, length = 20)
	private PackagingType packagingType;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal price;

	@Column(name = "image_url", length = 500)
	private String imageUrl;

	@Column(name = "image_alt", length = 200)
	private String imageAlt;

	@Column(name = "in_stock", nullable = false)
	private boolean inStock;

	@Column(nullable = false)
	private boolean active;

	protected Product() {
		// JPA needs a no-argument constructor
	}

	public Category getCategory() {
		return category;
	}

	public String getName() {
		return name;
	}

	public String getDescription() {
		return description;
	}

	public String getHowToUse() {
		return howToUse;
	}

	public String getSizeLabel() {
		return sizeLabel;
	}

	public PackagingType getPackagingType() {
		return packagingType;
	}

	public BigDecimal getPrice() {
		return price;
	}

	public String getImageUrl() {
		return imageUrl;
	}

	public String getImageAlt() {
		return imageAlt;
	}

	public boolean isInStock() {
		return inStock;
	}

	public boolean isActive() {
		return active;
	}

}
