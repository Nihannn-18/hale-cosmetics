package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

// What the owner's appointment page needs to run the consultation gate: the outcome if there is one, whether the customer may
// now request treatments, and whether an outcome can still be recorded here.
class AdminAppointmentGateDetailTests extends GateTestBase {

	private JsonNode detail(long id) throws Exception {
		return body(ownerGet(ADMIN + "/" + id));
	}

	private long confirmedConsultationFor(long customerId) {
		Instant start = freshDay();
		return insertAppointment(customerId, refNo(), "CONSULTATION", consultationServiceId(), "CONFIRMED", start, start, plus(start, 30), staffId());
	}

	@Test
	void aConfirmedConsultationWithNoOutcomeCanHaveOneRecorded() throws Exception {
		Account account = anAccount();
		long id = confirmedConsultationFor(account.customerId());

		JsonNode shown = detail(id);

		assertThat(shown.get("canRecordOutcome").asBoolean()).isTrue();
		assertThat(shown.has("consultationRecord")).isFalse();
		assertThat(shown.get("eligibility").get("eligible").asBoolean()).isFalse();
		assertThat(shown.get("eligibility").get("reason").asString()).isEqualTo("NO_CONSULTATION");
	}

	@Test
	void afterTheOutcomeIsRecordedTheDetailShowsItAndTheCustomerIsEligible() throws Exception {
		Account account = anAccount();
		long id = confirmedConsultationFor(account.customerId());
		assertThat(recordOutcome(id, "SUITABLE", "All clear").status()).isEqualTo(201);

		JsonNode shown = detail(id);

		assertThat(shown.get("status").asString()).isEqualTo("COMPLETED");
		assertThat(shown.get("canRecordOutcome").asBoolean()).isFalse();
		JsonNode record = shown.get("consultationRecord");
		assertThat(record.get("outcome").asString()).isEqualTo("SUITABLE");
		assertThat(record.get("notes").asString()).isEqualTo("All clear");
		assertThat(record.get("revoked").asBoolean()).isFalse();
		assertThat(record.get("id").asLong()).isPositive();
		assertThat(shown.get("eligibility").get("eligible").asBoolean()).isTrue();
		assertThat(shown.get("eligibility").get("reason").isNull()).isTrue();
	}

	@Test
	void aRevokedOutcomeIsShownAsRevokedAndTheCustomerIsNotEligible() throws Exception {
		Account account = anAccount();
		long record = record(account.customerId(), "SUITABLE", 10);
		long appointment = jdbc.queryForObject("SELECT appointment_id FROM consultation_records WHERE id = ?", Long.class, record);
		assertThat(revoke(record, "Skin condition changed").status()).isEqualTo(200);

		JsonNode shown = detail(appointment);

		assertThat(shown.get("consultationRecord").get("revoked").asBoolean()).isTrue();
		assertThat(shown.get("consultationRecord").get("revokedReason").asString()).isEqualTo("Skin condition changed");
		assertThat(shown.get("eligibility").get("reason").asString()).isEqualTo("REVOKED");
	}

	@Test
	void theDetailUsesTheCustomersMostRecentOutcomeNotTheOldest() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "SUITABLE", 50);
		long newest = record(account.customerId(), "FOLLOW_UP", 10);
		long appointment = jdbc.queryForObject("SELECT appointment_id FROM consultation_records WHERE id = ?", Long.class, newest);

		JsonNode shown = detail(appointment);

		assertThat(shown.get("eligibility").get("eligible").asBoolean()).isFalse();
		assertThat(shown.get("eligibility").get("reason").asString()).isEqualTo("FOLLOW_UP_NEEDED");
	}

	@Test
	void anOutcomeCannotBeRecordedForARequestARejectionOrATreatment() throws Exception {
		long requested = appointmentIn("REQUESTED");
		long rejected = appointmentIn("REJECTED");
		Instant start = freshDay();
		long treatment = insertAppointment(insertCustomer("94771234567", uniqueEmail()), refNo(), "TREATMENT", treatmentServiceId(), "CONFIRMED", start,
				start, plus(start, 60), staffId());

		assertThat(detail(requested).get("canRecordOutcome").asBoolean()).isFalse();
		assertThat(detail(rejected).get("canRecordOutcome").asBoolean()).isFalse();
		assertThat(detail(treatment).get("canRecordOutcome").asBoolean()).isFalse();
	}

	@Test
	void aCompletedConsultationWithNoOutcomeStillCanHaveOneRecorded() throws Exception {
		assertThat(detail(appointmentIn("COMPLETED")).get("canRecordOutcome").asBoolean()).isTrue();
	}

	@Test
	void everyActionAnswersWithTheSameFields() throws Exception {
		Account account = anAccount();
		long id = confirmedConsultationFor(account.customerId());

		JsonNode completed = body(complete(id));

		assertThat(completed.get("canRecordOutcome").asBoolean()).isTrue();
		assertThat(completed.get("eligibility").get("reason").asString()).isEqualTo("NO_CONSULTATION");
		assertThat(completed.get("actions")).isEmpty();
	}

	@Test
	void theTreatmentDetailShowsTheCustomersEligibilityToo() throws Exception {
		Account account = eligibleAccount();
		long treatment = jdbc.queryForObject("SELECT id FROM appointments WHERE ref_no = ?", Long.class,
				refNoOf(requestTreatment(account.session(), treatmentBody())));

		JsonNode shown = detail(treatment);

		assertThat(shown.get("type").asString()).isEqualTo("TREATMENT");
		assertThat(shown.get("eligibility").get("eligible").asBoolean()).isTrue();
		assertThat(shown.get("canRecordOutcome").asBoolean()).isFalse();
	}

}
