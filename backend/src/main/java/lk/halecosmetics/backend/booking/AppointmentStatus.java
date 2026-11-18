package lk.halecosmetics.backend.booking;

// Where an appointment is in its life. Every one starts REQUESTED (rule R2): only the owner's Confirm makes it CONFIRMED.
public enum AppointmentStatus {
	REQUESTED, CONFIRMED, COMPLETED, REJECTED, CANCELLED
}
