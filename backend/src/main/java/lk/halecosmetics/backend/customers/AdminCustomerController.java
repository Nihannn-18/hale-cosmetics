package lk.halecosmetics.backend.customers;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lk.halecosmetics.backend.common.PageResponse;

// The owner's customer directory (docs/02-api-design.md, section 13). Read-only: customers are made by orders, bookings and
// registration. Everything under /api/v1/admin needs the OWNER role.
@RestController
@RequestMapping("/api/v1/admin/customers")
public class AdminCustomerController {

	private final CustomerService customers;

	public AdminCustomerController(CustomerService customers) {
		this.customers = customers;
	}

	@GetMapping
	PageResponse<CustomerSummaryResponse> list(
			@RequestParam(required = false) String q,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return customers.list(q, page, size);
	}

	@GetMapping("/{id}")
	CustomerResponse get(@PathVariable Long id) {
		return customers.get(id);
	}

}
