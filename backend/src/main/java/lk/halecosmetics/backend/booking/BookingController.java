package lk.halecosmetics.backend.booking;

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

// Asking for an appointment, for customers and guests. The controller only reads the request and hands over to the service.
@RestController
@RequestMapping("/api/v1")
class BookingController {

	private final BookingService bookingService;
	private final ConsultationService consultations;

	BookingController(BookingService bookingService, ConsultationService consultations) {
		this.bookingService = bookingService;
		this.consultations = consultations;
	}

	// Public: a guest has no token, so token is null for them. A logged-in customer's token holds their user id. There
	// is no Location header, because looking a booking up needs the phone number as well as the reference.
	@PostMapping("/appointments/consultation")
	ResponseEntity<AppointmentResponse> requestConsultation(@Valid @RequestBody ConsultationRequest request,
			@AuthenticationPrincipal Jwt token) {
		Long userId = token == null ? null : Long.valueOf(token.getSubject());
		return ResponseEntity.status(HttpStatus.CREATED).body(bookingService.requestConsultation(request, userId));
	}

	// Rule R1: only a logged-in customer (SecurityConfig), and only through the consultation gate (BookingService). A refusal is
	// 409 TREATMENT_REQUIRES_CONSULTATION and nothing is saved.
	@PostMapping("/appointments/treatment")
	ResponseEntity<AppointmentResponse> requestTreatment(@Valid @RequestBody TreatmentRequest request,
			@AuthenticationPrincipal Jwt token) {
		return ResponseEntity.status(HttpStatus.CREATED).body(bookingService.requestTreatment(request, Long.valueOf(token.getSubject())));
	}

	// Whether the logged-in customer may request a treatment, and the category of the reason if not (never the owner's notes).
	@GetMapping("/me/eligibility")
	EligibilityResponse eligibility(@AuthenticationPrincipal Jwt token) {
		return consultations.mine(Long.valueOf(token.getSubject()));
	}

	// Public, but it needs both the reference and the phone. The phone is optional here only so that a missing one is
	// answered with the same 404 as a wrong one, instead of a 400 that would tell the caller what was missing.
	@GetMapping("/appointments/{refNo}")
	AppointmentResponse lookup(@PathVariable String refNo, @RequestParam(required = false) String phone) {
		return bookingService.lookup(refNo, phone);
	}

	// A logged-in customer's own appointments, newest first. /me/** is customer-only (see SecurityConfig).
	@GetMapping("/me/appointments")
	PageResponse<AppointmentSummaryResponse> myAppointments(@AuthenticationPrincipal Jwt token,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return bookingService.myAppointments(Long.valueOf(token.getSubject()), page, size);
	}

}
