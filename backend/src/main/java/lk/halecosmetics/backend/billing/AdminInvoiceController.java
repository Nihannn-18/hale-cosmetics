package lk.halecosmetics.backend.billing;

import java.net.URI;
import java.time.LocalDate;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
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
// request, call InvoiceService, build the answer. An invoice is never edited or deleted here: it is created, listed and read, paid
// (a payment is only ever added) and voided.
@RestController
@RequestMapping("/api/v1/admin/invoices")
public class AdminInvoiceController {

	private final InvoiceService invoices;
	private final InvoicePdfService pdfs;

	public AdminInvoiceController(InvoiceService invoices, InvoicePdfService pdfs) {
		this.invoices = invoices;
		this.pdfs = pdfs;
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

	// The branded A4 invoice. Shown in the browser's own viewer (inline) and named after the invoice when saved. Never cached: it
	// holds a customer's details and changes when a payment is recorded.
	@GetMapping("/{id}/pdf")
	ResponseEntity<byte[]> pdf(@PathVariable Long id) {
		InvoicePdfService.InvoicePdf file = pdfs.pdf(id);
		return ResponseEntity.ok().contentType(MediaType.APPLICATION_PDF).cacheControl(CacheControl.noStore())
				.header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(file.invoiceNo() + ".pdf").build().toString())
				.body(file.content());
	}

	// A payment has no address of its own (payments are only ever added): the answer is the invoice as it now is, and Location is
	// the invoice.
	@PostMapping("/{id}/payments")
	ResponseEntity<InvoiceResponse> recordPayment(@PathVariable Long id, @Valid @RequestBody PaymentRequest request) {
		InvoiceResponse updated = invoices.recordPayment(id, request);
		URI invoice = ServletUriComponentsBuilder.fromCurrentContextPath().path("/api/v1/admin/invoices/{id}").buildAndExpand(id).toUri();
		return ResponseEntity.created(invoice).body(updated);
	}

	@PatchMapping("/{id}/void")
	InvoiceResponse voidInvoice(@PathVariable Long id, @Valid @RequestBody VoidRequest request) {
		return invoices.voidInvoice(id, request);
	}

	// The address of the invoice just made: this request's address plus its id.
	private URI locationOf(Long id) {
		return ServletUriComponentsBuilder.fromCurrentRequest().path("/{id}").buildAndExpand(id).toUri();
	}

}
