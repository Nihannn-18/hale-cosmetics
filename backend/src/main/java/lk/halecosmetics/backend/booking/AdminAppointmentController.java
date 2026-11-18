package lk.halecosmetics.backend.booking;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

import org.springframework.format.annotation.DateTimeFormat;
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

// The owner's appointments. Everything under /api/v1/admin/** needs the OWNER role (see SecurityConfig), so this class does not
// check it again. The controller only reads the request and hands over to the service.
@RestController
@RequestMapping("/api/v1/admin")
class AdminAppointmentController {

	private final AdminAppointmentService adminAppointments;

	AdminAppointmentController(AdminAppointmentService adminAppointments) {
		this.adminAppointments = adminAppointments;
	}

	// from and to are dates (YYYY-MM-DD, Colombo days, both included) of the time the customer asked for. A status, a type or
	// a date that is not valid is a 400.
	@GetMapping("/appointments")
	PageResponse<AdminAppointmentSummaryResponse> appointments(
			@RequestParam(required = false) AppointmentStatus status,
			@RequestParam(required = false) AppointmentType type,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
			@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to,
			@RequestParam(defaultValue = "0") @Min(0) int page,
			@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
		return adminAppointments.list(status, type, from, to, page, size);
	}

	@GetMapping("/appointments/{id}")
	AdminAppointmentResponse appointment(@PathVariable Long id) {
		return adminAppointments.get(id);
	}

	// The body may be left out: the appointment is then booked for the time that was asked for.
	@PostMapping("/appointments/{id}/confirm")
	AdminAppointmentResponse confirm(@PathVariable Long id, @RequestBody(required = false) ConfirmRequest request) {
		return adminAppointments.confirm(id, request == null ? new ConfirmRequest(null, null, null) : request);
	}

	@PostMapping("/appointments/{id}/reject")
	AdminAppointmentResponse reject(@PathVariable Long id, @Valid @RequestBody ReasonRequest request) {
		return adminAppointments.reject(id, request.reason());
	}

	@PostMapping("/appointments/{id}/reschedule")
	AdminAppointmentResponse reschedule(@PathVariable Long id, @Valid @RequestBody RescheduleRequest request) {
		return adminAppointments.reschedule(id, request);
	}

	@PostMapping("/appointments/{id}/cancel")
	AdminAppointmentResponse cancel(@PathVariable Long id, @Valid @RequestBody ReasonRequest request) {
		return adminAppointments.cancel(id, request.reason());
	}

	@PostMapping("/appointments/{id}/complete")
	AdminAppointmentResponse complete(@PathVariable Long id) {
		return adminAppointments.complete(id);
	}

	// The confirmed appointments that overlap [from, to): from is included and to is not. Both are instants (2027-01-04T00:00:00Z).
	@GetMapping("/calendar")
	List<CalendarEntryResponse> calendar(@RequestParam Instant from, @RequestParam Instant to) {
		return adminAppointments.calendar(from, to);
	}

}
