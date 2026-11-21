package lk.halecosmetics.backend.catalog;

import java.math.BigDecimal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

// A treatment or consultation offered by Hale Aesthetic. Named AestheticService, not Service, so it
// is never confused with Spring's service layer.
@Entity
@Table(name = "services")
public class AestheticService extends BaseEntity {

	@Column(nullable = false, length = 150)
	private String name;

	@Column(columnDefinition = "text")
	private String description;

	@Column(nullable = false, precision = 12, scale = 2)
	private BigDecimal price;

	@Column(name = "duration_minutes", nullable = false)
	private int durationMinutes;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 15)
	private ServiceKind kind;

	@Column(nullable = false)
	private boolean active;

	protected AestheticService() {
		// JPA needs a no-argument constructor
	}

	public record Details(String name, String description, BigDecimal price, int durationMinutes, ServiceKind kind,
			boolean active) {
	}

	public static AestheticService create(Details details) {
		AestheticService service = new AestheticService();
		service.replaceWith(details);
		return service;
	}

	public void replaceWith(Details details) {
		this.name = details.name();
		this.description = details.description();
		this.price = details.price().setScale(2);
		this.durationMinutes = details.durationMinutes();
		this.kind = details.kind();
		this.active = details.active();
	}

	public void setActive(boolean active) {
		this.active = active;
	}

	public String getName() {
		return name;
	}

	public String getDescription() {
		return description;
	}

	public BigDecimal getPrice() {
		return price;
	}

	public int getDurationMinutes() {
		return durationMinutes;
	}

	public ServiceKind getKind() {
		return kind;
	}

	public boolean isActive() {
		return active;
	}

}
