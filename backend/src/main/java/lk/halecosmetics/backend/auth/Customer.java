package lk.halecosmetics.backend.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

// A person who orders or books. userId is null for a guest and set once they register.
@Entity
@Table(name = "customers")
public class Customer extends BaseEntity {

	@Column(name = "user_id")
	private Long userId;

	@Column(name = "full_name", nullable = false, length = 150)
	private String fullName;

	protected Customer() {
		// JPA needs a no-argument constructor
	}

	public Long getUserId() {
		return userId;
	}

	public String getFullName() {
		return fullName;
	}

}
