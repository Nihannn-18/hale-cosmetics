package lk.halecosmetics.backend.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;
import lk.halecosmetics.backend.common.Normalise;

// A person who orders or books. userId is null for a guest and set once they register. Phone is stored as
// digits with the country code (94771234567) and email trimmed and lowercased, so a returning guest always
// matches the same record.
@Entity
@Table(name = "customers")
public class Customer extends BaseEntity {

	@Column(name = "user_id")
	private Long userId;

	@Column(name = "full_name", nullable = false, length = 150)
	private String fullName;

	@Column(nullable = false, length = 20)
	private String phone;

	@Column(length = 255)
	private String email;

	@Column(length = 500)
	private String address;

	protected Customer() {
		// JPA needs a no-argument constructor
	}

	// phone must already be normalised (Normalise.phone); email is normalised here.
	public static Customer guest(String fullName, String phone, String email) {
		Customer customer = new Customer();
		customer.fullName = fullName;
		customer.phone = phone;
		customer.email = Normalise.email(email);
		return customer;
	}

	// The person registered: this record now belongs to their account.
	public void linkToUser(Long userId, String fullName) {
		this.userId = userId;
		this.fullName = fullName;
	}

	public Long getUserId() {
		return userId;
	}

	public String getFullName() {
		return fullName;
	}

	public String getPhone() {
		return phone;
	}

	public String getEmail() {
		return email;
	}

	public String getAddress() {
		return address;
	}

}
