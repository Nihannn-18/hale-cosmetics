package lk.halecosmetics.backend.booking;

import java.time.Instant;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.catalog.AestheticService;

// One appointment in full, for the owner. Unlike the customer's view it has the customer's contact details, their notes, the
// owner's reason, the resource, and actions: what the owner's buttons may do from here (the buttons are built from it, so the
// rules live in one place). Times are UTC.
public record AdminAppointmentResponse(
		Long id,
		String refNo,
		AppointmentType type,
		AppointmentStatus status,
		@JsonInclude(JsonInclude.Include.NON_NULL) ServiceInfo service,
		CustomerInfo customer,
		@JsonInclude(JsonInclude.Include.NON_NULL) String notes,
		@JsonInclude(JsonInclude.Include.NON_NULL) String decisionReason,
		Instant requestedStart,
		@JsonInclude(JsonInclude.Include.NON_NULL) Instant confirmedStart,
		@JsonInclude(JsonInclude.Include.NON_NULL) Instant confirmedEnd,
		@JsonInclude(JsonInclude.Include.NON_NULL) ResourceInfo resource,
		List<AppointmentAction> actions,
		// The consultation gate (rule R1): the owner's outcome for this consultation if one is recorded, whether the customer may
		// now request a treatment, and whether an outcome can still be recorded here.
		@JsonInclude(JsonInclude.Include.NON_NULL) ConsultationRecordResponse consultationRecord,
		EligibilityResponse eligibility,
		boolean canRecordOutcome,
		Instant createdAt) {

	public record ServiceInfo(Long id, String name, int durationMinutes) {
	}

	public record CustomerInfo(Long id, String fullName, String phone, String email) {
	}

	public record ResourceInfo(Long id, String name, ResourceType type) {
	}

	static AdminAppointmentResponse from(Appointment appointment, ConsultationRecord record, Eligibility eligibility) {
		AestheticService service = appointment.getService();
		Customer customer = appointment.getCustomer();
		Resource resource = appointment.getResource();
		return new AdminAppointmentResponse(appointment.getId(), appointment.getRefNo(), appointment.getType(),
				appointment.getStatus(),
				service == null ? null : new ServiceInfo(service.getId(), service.getName(), service.getDurationMinutes()),
				new CustomerInfo(customer.getId(), customer.getFullName(), customer.getPhone(), customer.getEmail()),
				appointment.getNotes(), appointment.getDecisionReason(), appointment.getRequestedStart(),
				appointment.getConfirmedStart(), appointment.getConfirmedEnd(),
				resource == null ? null : new ResourceInfo(resource.getId(), resource.getName(), resource.getType()),
				appointment.getStatus().actions(), record == null ? null : ConsultationRecordResponse.from(record),
				EligibilityResponse.from(eligibility),
				appointment.getType() == AppointmentType.CONSULTATION && appointment.getStatus().allowsOutcome() && record == null,
				appointment.getCreatedAt());
	}

}
