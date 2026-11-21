package lk.halecosmetics.backend.booking;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

// The owner's consultation outcomes. Everything under /api/v1/admin/** needs the OWNER role (see SecurityConfig). The
// controller only reads the request and hands over to the service.
@RestController
@RequestMapping("/api/v1/admin")
class AdminConsultationController {

	private final ConsultationService consultations;

	AdminConsultationController(ConsultationService consultations) {
		this.consultations = consultations;
	}

	@PostMapping("/consultations")
	ResponseEntity<ConsultationRecordResponse> record(@Valid @RequestBody ConsultationOutcomeRequest request) {
		return ResponseEntity.status(HttpStatus.CREATED).body(consultations.record(request));
	}

	@PatchMapping("/consultations/{id}/revoke")
	ConsultationRecordResponse revoke(@PathVariable Long id, @Valid @RequestBody ReasonRequest request) {
		return consultations.revoke(id, request.reason());
	}

	@GetMapping("/customers/{id}/eligibility")
	AdminEligibilityResponse eligibility(@PathVariable Long id) {
		return consultations.ofCustomer(id);
	}

}
