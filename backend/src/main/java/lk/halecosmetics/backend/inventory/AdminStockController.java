package lk.halecosmetics.backend.inventory;

import java.net.URI;
import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lk.halecosmetics.backend.common.PageResponse;

// The owner's purchases, manual stock adjustments and stock movement history. Everything under /api/v1/admin/** needs the
// OWNER role (see SecurityConfig). Thin on purpose: read the request, call StockService, build the answer. There is no endpoint
// that records usage, and none that edits or deletes a purchase or a movement (rule R5).
@RestController
@RequestMapping("/api/v1/admin")
public class AdminStockController {

	private final StockService stock;

	public AdminStockController(StockService stock) {
		this.stock = stock;
	}

	@PostMapping("/purchases")
	ResponseEntity<PurchaseResponse> recordPurchase(@Valid @RequestBody PurchaseRequest request) {
		PurchaseResponse created = stock.recordPurchase(request);
		return ResponseEntity.created(locationOf(created.id())).body(created);
	}

	@GetMapping("/purchases")
	PageResponse<PurchaseResponse> purchases(
			@RequestParam(required = false) Long material,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return stock.purchases(material, from, to, page, size);
	}

	@PostMapping("/stock-adjustments")
	ResponseEntity<StockMovementResponse> adjust(@Valid @RequestBody AdjustmentRequest request) {
		return ResponseEntity.status(HttpStatus.CREATED).body(stock.recordAdjustment(request));
	}

	@GetMapping("/stock-movements")
	PageResponse<StockMovementResponse> movements(
			@RequestParam(required = false) Long material,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return stock.movements(material, page, size);
	}

	// The address of the purchase just made: this request's address plus its id.
	private URI locationOf(Long id) {
		return ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(id).toUri();
	}

}
