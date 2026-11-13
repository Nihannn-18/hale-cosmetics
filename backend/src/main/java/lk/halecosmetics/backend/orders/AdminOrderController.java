package lk.halecosmetics.backend.orders;

import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lk.halecosmetics.backend.common.PageResponse;

// The owner's orders. Everything under /api/v1/admin/** needs the OWNER role (see SecurityConfig), so this class does
// not check it again. The controller only reads the request and hands over to the service.
@RestController
@RequestMapping("/api/v1/admin")
class AdminOrderController {

	private final AdminOrderService adminOrders;

	AdminOrderController(AdminOrderService adminOrders) {
		this.adminOrders = adminOrders;
	}

	// from and to are dates (YYYY-MM-DD, Colombo days, both included). A status or a date that is not valid is a 400.
	@GetMapping("/orders")
	PageResponse<AdminOrderSummaryResponse> orders(
			@RequestParam(required = false) OrderStatus status,
			@RequestParam(required = false) String q,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return adminOrders.list(status, q, from, to, page, size);
	}

	@GetMapping("/orders/{id}")
	AdminOrderResponse order(@PathVariable Long id) {
		return adminOrders.get(id);
	}

	@PatchMapping("/orders/{id}/status")
	AdminOrderResponse changeStatus(@PathVariable Long id, @Valid @RequestBody OrderStatusRequest request) {
		return adminOrders.changeStatus(id, request.status());
	}

}
