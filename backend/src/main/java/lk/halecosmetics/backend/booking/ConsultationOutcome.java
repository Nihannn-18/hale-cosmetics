package lk.halecosmetics.backend.booking;

// What the owner decided after a consultation. SUITABLE unlocks treatment requests (rule R1); FOLLOW_UP means a new consultation
// is needed first; NOT_SUITABLE means treatments are not suitable. The words match the CHECK constraint on
// consultation_records.outcome.
public enum ConsultationOutcome {
	SUITABLE, NOT_SUITABLE, FOLLOW_UP
}
