package lk.halecosmetics.backend.booking;

import java.time.Instant;

import com.fasterxml.jackson.annotation.JsonInclude;

// One row of the owner's inbox: enough to choose which one to open. The id is for the link to the detail page.
public record AdminAppointmentSummaryResponse(
		Long id,
		String refNo,
		AppointmentType type,
		AppointmentStatus status,
		@JsonInclude(JsonInclude.Include.NON_NULL) String serviceName,
		String customerName,
		String customerPhone,
		Instant requestedStart,
		@JsonInclude(JsonInclude.Include.NON_NULL) Instant confirmedStart,
		Instant createdAt) {

	static AdminAppointmentSummaryResponse from(Appointment appointment) {
		return new AdminAppointmentSummaryResponse(appointment.getId(), appointment.getRefNo(), appointment.getType(),
				appointment.getStatus(), appointment.getService() == null ? null : appointment.getService().getName(),
				appointment.getCustomer().getFullName(), appointment.getCustomer().getPhone(), appointment.getRequestedStart(),
				appointment.getConfirmedStart(), appointment.getCreatedAt());
	}

}
