package lk.halecosmetics.backend.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;
import lk.halecosmetics.backend.common.Normalise;

// A login: the owner or a customer. Never returned by the API (DTOs only), and the hash never leaves the backend.
@Entity
@Table(name = "users")
public class User extends BaseEntity {

	@Column(nullable = false, length = 255)
	private String email;

	@Column(name = "password_hash", nullable = false, length = 100)
	private String passwordHash;

	@Enumerated(EnumType.STRING)
	@Column(nullable = false, length = 20)
	private Role role;

	@Column(nullable = false)
	private boolean enabled = true;

	protected User() {
		// JPA needs a no-argument constructor
	}

	public User(String email, String passwordHash, Role role) {
		this.email = Normalise.email(email);
		this.passwordHash = passwordHash;
		this.role = role;
	}

	public String getEmail() {
		return email;
	}

	public String getPasswordHash() {
		return passwordHash;
	}

	public Role getRole() {
		return role;
	}

	public boolean isEnabled() {
		return enabled;
	}

	public void setEnabled(boolean enabled) {
		this.enabled = enabled;
	}

}
