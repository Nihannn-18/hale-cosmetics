package lk.halecosmetics.backend.orders;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lk.halecosmetics.backend.common.PageResponse;

// Orders for customers and guests. The controller only reads the request and hands over to the service.
@RestController
@RequestMapping("/api/v1")
class OrderController {

	private final OrderService orderService;

	OrderController(OrderService orderService) {
		this.orderService = orderService;
	}

	// Public: a guest has no token, so token is null for them. A logged-in customer's token holds their user id.
	// There is no Location header, because looking an order up needs the phone number as well as the reference.
	@PostMapping("/orders")
	ResponseEntity<OrderResponse> place(@Valid @RequestBody PlaceOrderRequest request,
			@AuthenticationPrincipal Jwt token) {
		Long userId = token == null ? null : Long.valueOf(token.getSubject());
		return ResponseEntity.status(HttpStatus.CREATED).body(orderService.place(request, userId));
	}

	// "What would this cost?" for the cart page. Public, creates nothing, so it answers 200 and not 201.
	@PostMapping("/orders/quote")
	QuoteResponse quote(@Valid @RequestBody QuoteRequest request) {
		return orderService.quote(request);
	}

	// Public, but it needs both the reference and the phone. The phone is optional here only so that a missing one is
	// answered with the same 404 as a wrong one, instead of a 400 that would tell the caller what was missing.
	@GetMapping("/orders/{orderNo}")
	OrderResponse lookup(@PathVariable String orderNo, @RequestParam(required = false) String phone) {
		return orderService.lookup(orderNo, phone);
	}

	// A logged-in customer's own orders, newest first. /me/** is customer-only (see SecurityConfig).
	@GetMapping("/me/orders")
	PageResponse<OrderSummaryResponse> myOrders(@AuthenticationPrincipal Jwt token,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return orderService.myOrders(Long.valueOf(token.getSubject()), page, size);
	}

	@GetMapping("/me/orders/{orderNo}")
	OrderResponse myOrder(@AuthenticationPrincipal Jwt token, @PathVariable String orderNo) {
		return orderService.myOrder(Long.valueOf(token.getSubject()), orderNo);
	}

}
