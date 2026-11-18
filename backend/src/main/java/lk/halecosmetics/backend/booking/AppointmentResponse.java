package lk.halecosmetics.backend.booking;

import java.time.Instant;

import com.fasterxml.jackson.annotation.JsonInclude;

// An appointment as the customer sees it: its status and times and a plain sentence saying where it stands. Never the
// owner's reason, the resource, the notes or the customer's details. Times are UTC. The confirmed times appear once the
// owner has confirmed.
public record AppointmentResponse(
		String refNo,
		AppointmentType type,
		AppointmentStatus status,
		@JsonInclude(JsonInclude.Include.NON_NULL) String serviceName,
		Instant requestedStart,
		@JsonInclude(JsonInclude.Include.NON_NULL) Instant confirmedStart,
		@JsonInclude(JsonInclude.Include.NON_NULL) Instant confirmedEnd,
		String message,
		Instant createdAt) {

	static AppointmentResponse from(Appointment appointment) {
		return new AppointmentResponse(appointment.getRefNo(), appointment.getType(), appointment.getStatus(),
				appointment.getService() == null ? null : appointment.getService().getName(),
				appointment.getRequestedStart(), appointment.getConfirmedStart(), appointment.getConfirmedEnd(),
				messageFor(appointment.getStatus()), appointment.getCreatedAt());
	}

	private static String messageFor(AppointmentStatus status) {
		return switch (status) {
			case REQUESTED -> "Your request is pending. We will confirm it with you.";
			case CONFIRMED -> "Your appointment is confirmed.";
			case COMPLETED -> "This appointment is complete.";
			case REJECTED -> "We could not confirm this time. Please contact us to arrange another.";
			case CANCELLED -> "This appointment was cancelled.";
		};
	}

}
