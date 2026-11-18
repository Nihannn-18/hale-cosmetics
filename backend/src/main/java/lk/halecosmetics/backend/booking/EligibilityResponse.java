package lk.halecosmetics.backend.booking;

import java.time.Instant;

import com.fasterxml.jackson.annotation.JsonInclude;

// What a customer is told about treatments: whether they may request one and, if not, the category of the reason. Never the
// owner's notes. reason is null when they are eligible. decidedAt is when the owner recorded the suitable outcome that opened
// treatments (the page says "Consultation completed 28 Oct 2026"); it is left out when they are not eligible.
public record EligibilityResponse(boolean eligible, EligibilityReason reason, @JsonInclude(JsonInclude.Include.NON_NULL) Instant decidedAt) {

	static EligibilityResponse from(Eligibility eligibility) {
		Instant decidedAt = eligibility.eligible() ? eligibility.decidingRecord().getCreatedAt() : null;
		return new EligibilityResponse(eligibility.eligible(), eligibility.reason(), decidedAt);
	}

}
