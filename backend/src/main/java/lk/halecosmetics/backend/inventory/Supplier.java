package lk.halecosmetics.backend.inventory;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lk.halecosmetics.backend.common.BaseEntity;

// A business Hale buys raw materials from. Just a name and, if the owner has it, a phone. Named Supplier, not Service or
// Vendor, as the owner says "supplier" (A8).
@Entity
@Table(name = "suppliers")
public class Supplier extends BaseEntity {

	@Column(nullable = false, length = 150)
	private String name;

	@Column(length = 20)
	private String phone;

	protected Supplier() {
		// JPA needs a no-argument constructor
	}

	public Supplier(String name, String phone) {
		changeTo(name, phone);
	}

	public void changeTo(String name, String phone) {
		this.name = name;
		this.phone = phone;
	}

	public String getName() {
		return name;
	}

	public String getPhone() {
		return phone;
	}

}
