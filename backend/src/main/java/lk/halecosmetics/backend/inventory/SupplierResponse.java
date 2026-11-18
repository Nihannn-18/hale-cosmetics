package lk.halecosmetics.backend.inventory;

import com.fasterxml.jackson.annotation.JsonInclude;

// A supplier as the owner's pages need it. The phone is left out of the JSON when there is none.
public record SupplierResponse(Long id, String name, @JsonInclude(JsonInclude.Include.NON_NULL) String phone) {

	static SupplierResponse from(Supplier supplier) {
		return new SupplierResponse(supplier.getId(), supplier.getName(), supplier.getPhone());
	}

}
