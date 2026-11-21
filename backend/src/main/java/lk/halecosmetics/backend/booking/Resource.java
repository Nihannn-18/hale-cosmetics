package lk.halecosmetics.backend.booking;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

// A person or a room that an appointment holds. For v1 there is one staff member and one room (seeded), and the owner picks
// which one an appointment uses when confirming it. Rule R3 is about a resource: it cannot be in two places at once.
@Entity
@Table(name = "resources")
public class Resource extends BaseEntity {

	@Column(nullable = false, length = 100)
	private String name;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 10)
	private ResourceType type;

	@Column(nullable = false)
	private boolean active;

	protected Resource() {
		// JPA needs a no-argument constructor
	}

	public String getName() {
		return name;
	}

	public ResourceType getType() {
		return type;
	}

	public boolean isActive() {
		return active;
	}

}
