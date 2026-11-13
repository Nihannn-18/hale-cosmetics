package lk.halecosmetics.backend.orders;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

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

}
