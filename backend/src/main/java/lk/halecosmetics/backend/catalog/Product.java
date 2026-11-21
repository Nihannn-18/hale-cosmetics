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

	// What the owner can set on a product, as one value, so create and replace share the same list of fields.
	public record Details(String name, String description, String howToUse, String sizeLabel,
			PackagingType packagingType, BigDecimal price, boolean inStock, boolean active) {
	}

	public static Product create(Category category, Details details) {
		Product product = new Product();
		product.replaceWith(category, details);
		return product;
	}

	public void replaceWith(Category category, Details details) {
		this.category = category;
		this.name = details.name();
		this.description = details.description();
		this.howToUse = details.howToUse();
		this.sizeLabel = details.sizeLabel();
		this.packagingType = details.packagingType();
		// Prices always have two decimals ("2000.00"), whatever the request sent.
		this.price = details.price().setScale(2);
		this.inStock = details.inStock();
		this.active = details.active();
	}

	public void setImage(String imageUrl, String imageAlt) {
		this.imageUrl = imageUrl;
		this.imageAlt = imageAlt;
	}

	public void setActive(boolean active) {
		this.active = active;
	}

	public void setInStock(boolean inStock) {
		this.inStock = inStock;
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
