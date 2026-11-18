package lk.halecosmetics.backend.booking;

import java.time.Instant;

// One confirmed appointment on the owner's calendar. The title is what the calendar shows on the block: the service and who.
public record CalendarEntryResponse(
		Long id,
		String refNo,
		AppointmentType type,
		String title,
		Instant start,
		Instant end,
		Long resourceId,
		AppointmentStatus status) {

	static CalendarEntryResponse from(Appointment appointment) {
		String what = appointment.getService() == null ? "Consultation" : appointment.getService().getName();
		return new CalendarEntryResponse(appointment.getId(), appointment.getRefNo(), appointment.getType(),
				what + " · " + appointment.getCustomer().getFullName(), appointment.getConfirmedStart(),
				appointment.getConfirmedEnd(), appointment.getResource().getId(), appointment.getStatus());
	}

}
