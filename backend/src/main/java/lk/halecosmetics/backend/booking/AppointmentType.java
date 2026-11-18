package lk.halecosmetics.backend.booking;

// What an appointment is for. A consultation is how the owner decides whether a customer may have treatments (rule R1); a
// treatment is only ever requested by a customer who passed that gate.
public enum AppointmentType {
	CONSULTATION, TREATMENT
}
