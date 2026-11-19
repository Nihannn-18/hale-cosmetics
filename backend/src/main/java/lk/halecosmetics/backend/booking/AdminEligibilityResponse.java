package lk.halecosmetics.backend.booking;

import com.fasterxml.jackson.annotation.JsonInclude;

// One customer's eligibility as the owner sees it: the same answer a customer gets, plus the record that decided it (with the
// owner's notes). There is no deciding record for a customer who has had no consultation recorded.
public record AdminEligibilityResponse(
		Long customerId,
		boolean eligible,
		EligibilityReason reason,
		@JsonInclude(JsonInclude.Include.NON_NULL) ConsultationRecordResponse decidingRecord) {

	public static AdminEligibilityResponse from(Long customerId, Eligibility eligibility) {
		ConsultationRecord deciding = eligibility.decidingRecord();
		return new AdminEligibilityResponse(customerId, eligibility.eligible(), eligibility.reason(),
				deciding == null ? null : ConsultationRecordResponse.from(deciding));
	}

}
