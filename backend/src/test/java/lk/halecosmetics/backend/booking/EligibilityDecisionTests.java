package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.auth.Customer;

// Rule R1 as a pure function, with no database: the customer's most recent consultation record that has not been revoked
// decides. The cases are written out by hand, and then every list of up to three records is checked against the one-line
// statement of the rule, so no order or combination of revokes can slip through.
class EligibilityDecisionTests {

	private static ConsultationRecord record(ConsultationOutcome outcome, boolean revoked) {
		Customer customer = Customer.guest("Test", "94771234567", "a@example.test");
		Appointment appointment = Appointment.request("BKG-000001", customer, AppointmentType.CONSULTATION, null, Instant.now(), null);
		ConsultationRecord record = ConsultationRecord.of(appointment, outcome, "private");
		if (revoked) {
			record.revoke("changed");
		}
		return record;
	}

	private static ConsultationRecord suitable() {
		return record(ConsultationOutcome.SUITABLE, false);
	}

	private static ConsultationRecord followUp() {
		return record(ConsultationOutcome.FOLLOW_UP, false);
	}

	private static ConsultationRecord notSuitable() {
		return record(ConsultationOutcome.NOT_SUITABLE, false);
	}

	private static ConsultationRecord revoked(ConsultationOutcome outcome) {
		return record(outcome, true);
	}

	@Test
	void noRecordsMeansNoConsultation() {
		Eligibility result = Eligibility.decide(List.of());

		assertThat(result.eligible()).isFalse();
		assertThat(result.reason()).isEqualTo(EligibilityReason.NO_CONSULTATION);
		assertThat(result.decidingRecord()).isNull();
	}

	@Test
	void aSuitableRecordIsEligibleWithNoReasonAndIsTheDecidingRecord() {
		ConsultationRecord only = suitable();

		Eligibility result = Eligibility.decide(List.of(only));

		assertThat(result.eligible()).isTrue();
		assertThat(result.reason()).isNull();
		assertThat(result.decidingRecord()).isSameAs(only);
	}

	@Test
	void notSuitableAndFollowUpGiveTheirOwnReasons() {
		ConsultationRecord notSuitable = notSuitable();
		ConsultationRecord followUp = followUp();

		assertThat(Eligibility.decide(List.of(notSuitable)).reason()).isEqualTo(EligibilityReason.NOT_SUITABLE);
		assertThat(Eligibility.decide(List.of(notSuitable)).decidingRecord()).isSameAs(notSuitable);
		assertThat(Eligibility.decide(List.of(followUp)).reason()).isEqualTo(EligibilityReason.FOLLOW_UP_NEEDED);
		assertThat(Eligibility.decide(List.of(followUp)).decidingRecord()).isSameAs(followUp);
	}

	@Test
	void theNewestRecordDecidesNotTheOldest() {
		assertThat(Eligibility.decide(List.of(followUp(), suitable())).reason()).isEqualTo(EligibilityReason.FOLLOW_UP_NEEDED);
		assertThat(Eligibility.decide(List.of(suitable(), followUp())).eligible()).isTrue();
		assertThat(Eligibility.decide(List.of(notSuitable(), suitable(), followUp())).reason()).isEqualTo(EligibilityReason.NOT_SUITABLE);
	}

	@Test
	void aRevokedRecordIsSkippedAndTheNextMostRecentDecides() {
		ConsultationRecord older = notSuitable();

		Eligibility result = Eligibility.decide(List.of(revoked(ConsultationOutcome.SUITABLE), older));

		assertThat(result.eligible()).isFalse();
		assertThat(result.reason()).isEqualTo(EligibilityReason.NOT_SUITABLE);
		assertThat(result.decidingRecord()).isSameAs(older);
	}

	@Test
	void whenEveryRecordIsRevokedTheReasonIsRevokedAndTheLatestIsTheLastWord() {
		ConsultationRecord latest = revoked(ConsultationOutcome.SUITABLE);

		Eligibility result = Eligibility.decide(List.of(latest, revoked(ConsultationOutcome.SUITABLE)));

		assertThat(result.eligible()).isFalse();
		assertThat(result.reason()).isEqualTo(EligibilityReason.REVOKED);
		assertThat(result.decidingRecord()).isSameAs(latest);
	}

	// Every list of up to three records, each with any outcome and either revoked or not, against the rule in one sentence.
	@Test
	void everyShortListAgreesWithTheRuleStatedPlainly() {
		List<ConsultationRecord> options = new ArrayList<>();
		for (ConsultationOutcome outcome : ConsultationOutcome.values()) {
			options.add(record(outcome, false));
			options.add(record(outcome, true));
		}
		List<List<ConsultationRecord>> lists = new ArrayList<>();
		lists.add(List.of());
		for (ConsultationRecord first : options) {
			lists.add(List.of(first));
			for (ConsultationRecord second : options) {
				lists.add(List.of(first, second));
				for (ConsultationRecord third : options) {
					lists.add(List.of(first, second, third));
				}
			}
		}

		for (List<ConsultationRecord> newestFirst : lists) {
			Optional<ConsultationRecord> deciding = newestFirst.stream().filter(record -> !record.isRevoked()).findFirst();
			Eligibility result = Eligibility.decide(newestFirst);

			boolean shouldBeEligible = deciding.isPresent() && deciding.get().getOutcome() == ConsultationOutcome.SUITABLE;
			assertThat(result.eligible()).as(describe(newestFirst)).isEqualTo(shouldBeEligible);
			assertThat(result.reason() == null).as(describe(newestFirst)).isEqualTo(shouldBeEligible);
			if (newestFirst.isEmpty()) {
				assertThat(result.decidingRecord()).isNull();
			} else if (deciding.isPresent()) {
				assertThat(result.decidingRecord()).as(describe(newestFirst)).isSameAs(deciding.get());
			} else {
				assertThat(result.reason()).isEqualTo(EligibilityReason.REVOKED);
				assertThat(result.decidingRecord()).isSameAs(newestFirst.get(0));
			}
		}
		assertThat(lists).hasSize(1 + 6 + 36 + 216);
	}

	private static String describe(List<ConsultationRecord> records) {
		return records.stream().map(record -> record.getOutcome() + (record.isRevoked() ? "(revoked)" : "")).toList().toString();
	}

}
