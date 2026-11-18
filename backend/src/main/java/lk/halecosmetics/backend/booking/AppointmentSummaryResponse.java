package lk.halecosmetics.backend.booking;

import java.time.Instant;

import com.fasterxml.jackson.annotation.JsonInclude;

// One row of a customer's appointment history: enough for the list. The confirmed start is there once the owner has
// confirmed, because that is the time the customer should turn up.
public record AppointmentSummaryResponse(
		String refNo,
		AppointmentType type,
		AppointmentStatus status,
		@JsonInclude(JsonInclude.Include.NON_NULL) String serviceName,
		Instant requestedStart,
		@JsonInclude(JsonInclude.Include.NON_NULL) Instant confirmedStart,
		Instant createdAt) {

	static AppointmentSummaryResponse from(Appointment appointment) {
		return new AppointmentSummaryResponse(appointment.getRefNo(), appointment.getType(), appointment.getStatus(),
				appointment.getService() == null ? null : appointment.getService().getName(),
				appointment.getRequestedStart(), appointment.getConfirmedStart(), appointment.getCreatedAt());
	}

}
