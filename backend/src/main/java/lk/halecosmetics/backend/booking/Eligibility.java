package lk.halecosmetics.backend.booking;

import java.util.List;

// Rule R1 as one function: may this customer request a treatment? The most recent consultation record that has not been
// revoked decides. A later FOLLOW_UP or NOT_SUITABLE therefore takes the access away until a new SUITABLE is recorded, and a
// consultation that was booked, confirmed or even completed but has no outcome decides nothing, because there is no record.
// decidingRecord is the record that decided (when every record was revoked, the latest one, as the last word).
public record Eligibility(boolean eligible, EligibilityReason reason, ConsultationRecord decidingRecord) {

	// newestFirst is the customer's records, the most recent first.
	public static Eligibility decide(List<ConsultationRecord> newestFirst) {
		if (newestFirst.isEmpty()) {
			return new Eligibility(false, EligibilityReason.NO_CONSULTATION, null);
		}
		for (ConsultationRecord record : newestFirst) {
			if (record.isRevoked()) {
				continue;
			}
			return switch (record.getOutcome()) {
				case SUITABLE -> new Eligibility(true, null, record);
				case NOT_SUITABLE -> new Eligibility(false, EligibilityReason.NOT_SUITABLE, record);
				case FOLLOW_UP -> new Eligibility(false, EligibilityReason.FOLLOW_UP_NEEDED, record);
			};
		}
		return new Eligibility(false, EligibilityReason.REVOKED, newestFirst.get(0));
	}

}
