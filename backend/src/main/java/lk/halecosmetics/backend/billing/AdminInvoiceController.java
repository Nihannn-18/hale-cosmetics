package lk.halecosmetics.backend.billing;

import java.net.URI;
import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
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

// The owner's invoices. Everything under /api/v1/admin/** needs the OWNER role (see SecurityConfig). Thin on purpose: read the
// request, call InvoiceService, build the answer. An invoice is never edited or deleted here: it is created, listed and read.
@RestController
@RequestMapping("/api/v1/admin/invoices")
public class AdminInvoiceController {

	private final InvoiceService invoices;

	public AdminInvoiceController(InvoiceService invoices) {
		this.invoices = invoices;
	}

	@PostMapping
	ResponseEntity<InvoiceResponse> create(@Valid @RequestBody InvoiceRequest request) {
		InvoiceResponse created = invoices.create(request);
		return ResponseEntity.created(locationOf(created.id())).body(created);
	}

	@GetMapping
	PageResponse<InvoiceSummaryResponse> list(
			@RequestParam(required = false) InvoiceStatus status,
			@RequestParam(required = false) String q,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return invoices.list(status, q, from, to, page, size);
	}

	@GetMapping("/{id}")
	InvoiceResponse get(@PathVariable Long id) {
		return invoices.get(id);
	}

	// The address of the invoice just made: this request's address plus its id.
	private URI locationOf(Long id) {
		return ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(id).toUri();
	}

}
