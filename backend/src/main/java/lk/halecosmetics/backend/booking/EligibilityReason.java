package lk.halecosmetics.backend.booking;

// Why a customer may not request a treatment (rule R1). It tells the category only, never the owner's notes.
public enum EligibilityReason {
	// No consultation outcome has been recorded for them yet. Booking a consultation does not count.
	NO_CONSULTATION,
	// Their most recent outcome that has not been revoked says treatments are not suitable.
	NOT_SUITABLE,
	// Their most recent outcome that has not been revoked says another consultation is needed first.
	FOLLOW_UP_NEEDED,
	// Every outcome they had has been revoked by the owner.
	REVOKED
}
