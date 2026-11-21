package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// POST /api/v1/admin/consultations and PATCH /admin/consultations/{id}/revoke: the owner records what they decided after a
// consultation, and may take it back. The outcome and the notes are the owner's: a customer is never shown the notes, and
// only learns the category (SUITABLE and so on) through their eligibility.
class ConsultationRecordTests extends GateTestBase {

	private static List<String> keys(JsonNode node) {
		List<String> keys = new ArrayList<>();
		node.propertyNames().forEach(keys::add);
		return keys;
	}

	// --- recording an outcome ----------------------------------------------------------------------------------------

	@Test
	void recordingAnOutcomeForAConfirmedConsultationSavesItAndCompletesTheConsultation() throws Exception {
		long customer = insertCustomer("94771234567", uniqueEmail());
		Instant start = freshDay();
		long appointment = insertAppointment(customer, refNo(), "CONSULTATION", consultationServiceId(), "CONFIRMED", start, start,
				plus(start, 30), staffId());

		Reply reply = recordOutcome(appointment, "SUITABLE", "Skin assessment, no contraindications.");

		assertThat(reply.status()).isEqualTo(201);
		JsonNode record = body(reply);
		assertThat(record.get("id").asLong()).isPositive();
		assertThat(record.get("appointmentId").asLong()).isEqualTo(appointment);
		assertThat(record.get("customerId").asLong()).isEqualTo(customer);
		assertThat(record.get("outcome").asString()).isEqualTo("SUITABLE");
		assertThat(record.get("notes").asString()).isEqualTo("Skin assessment, no contraindications.");
		assertThat(record.get("revoked").asBoolean()).isFalse();
		assertThat(record.has("revokedReason")).isFalse();
		assertThat(Instant.parse(record.get("createdAt").asString())).isBetween(Instant.now().minusSeconds(60), Instant.now().plusSeconds(60));
		assertThat(keys(record)).containsExactlyInAnyOrder("id", "appointmentId", "customerId", "outcome", "notes", "revoked", "createdAt");
		assertThat(statusOf(appointment)).isEqualTo("COMPLETED");
	}

	@Test
	void anAlreadyCompletedConsultationCanHaveItsOutcomeRecordedToo() throws Exception {
		long appointment = appointmentIn("COMPLETED");

		assertThat(recordOutcome(appointment, "NOT_SUITABLE", null).status()).isEqualTo(201);
		assertThat(statusOf(appointment)).isEqualTo("COMPLETED");
	}

	@Test
	void everyOutcomeCanBeRecordedAndTheNotesAreOptional() throws Exception {
		for (String outcome : List.of("SUITABLE", "NOT_SUITABLE", "FOLLOW_UP")) {
			Reply reply = recordOutcome(appointmentIn("CONFIRMED"), outcome, null);

			assertThat(reply.status()).as(outcome).isEqualTo(201);
			assertThat(body(reply).get("outcome").asString()).isEqualTo(outcome);
			assertThat(body(reply).has("notes")).isFalse();
		}
	}

	@Test
	void anOutcomeCanOnlyBeRecordedForAConsultationThatCouldHaveHappened() throws Exception {
		for (String status : List.of("REQUESTED", "REJECTED", "CANCELLED")) {
			long appointment = appointmentIn(status);

			Reply reply = recordOutcome(appointment, "SUITABLE", null);

			assertThat(reply.status()).as(status).isEqualTo(409);
			assertThat(body(reply).get("code").asString()).isEqualTo(INVALID);
			assertThat(body(reply).get("message").asString()).isEqualTo(
					"An appointment that is " + status.toLowerCase() + " cannot have an outcome recorded.");
			assertThat(jdbc.queryForObject("SELECT count(*) FROM consultation_records WHERE appointment_id = ?", Long.class, appointment)).isZero();
			assertThat(statusOf(appointment)).isEqualTo(status);
		}
	}

	@Test
	void aTreatmentHasNoOutcome() throws Exception {
		Instant start = freshDay();
		long treatment = insertAppointment(insertCustomer("94771234567", uniqueEmail()), refNo(), "TREATMENT", treatmentServiceId(), "CONFIRMED",
				start, start, plus(start, 60), staffId());

		Reply reply = recordOutcome(treatment, "SUITABLE", null);

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo("NOT_A_CONSULTATION");
		assertThat(statusOf(treatment)).isEqualTo("CONFIRMED");
	}

	@Test
	void aConsultationHasOneOutcomeAndASecondIsRefused() throws Exception {
		long appointment = appointmentIn("CONFIRMED");
		assertThat(recordOutcome(appointment, "FOLLOW_UP", null).status()).isEqualTo(201);

		Reply second = recordOutcome(appointment, "SUITABLE", null);

		assertThat(second.status()).isEqualTo(409);
		assertThat(body(second).get("code").asString()).isEqualTo("OUTCOME_ALREADY_RECORDED");
		assertThat(jdbc.queryForObject("SELECT outcome FROM consultation_records WHERE appointment_id = ?", String.class, appointment))
				.isEqualTo("FOLLOW_UP");
	}

	@Test
	void whenTheOutcomeIsRecordedSeveralTimesAtOnceExactlyOneSucceeds() throws Exception {
		int threads = 5;
		java.util.concurrent.ExecutorService pool = java.util.concurrent.Executors.newFixedThreadPool(threads);
		try {
			long appointment = appointmentIn("CONFIRMED");
			java.util.concurrent.CountDownLatch ready = new java.util.concurrent.CountDownLatch(threads);
			java.util.concurrent.CountDownLatch go = new java.util.concurrent.CountDownLatch(1);
			List<java.util.concurrent.Future<Integer>> replies = new ArrayList<>();
			for (int i = 0; i < threads; i++) {
				replies.add(pool.submit(() -> {
					ready.countDown();
					go.await();
					return recordOutcome(appointment, "SUITABLE", null).status();
				}));
			}
			ready.await();
			go.countDown();
			List<Integer> statuses = new ArrayList<>();
			for (java.util.concurrent.Future<Integer> reply : replies) {
				statuses.add(reply.get(60, java.util.concurrent.TimeUnit.SECONDS));
			}

			assertThat(statuses.stream().filter(status -> status == 201).count()).as(statuses.toString()).isEqualTo(1);
			assertThat(statuses.stream().filter(status -> status == 409).count()).as(statuses.toString()).isEqualTo(threads - 1);
		} finally {
			pool.shutdownNow();
		}
	}

	@Test
	void theOutcomeMustBeOneOfTheThreeAndTheAppointmentMustExist() throws Exception {
		long appointment = appointmentIn("CONFIRMED");

		Reply none = ownerPost(CONSULTATIONS, Map.of("appointmentId", appointment));
		Reply unknown = recordOutcome(appointment, "MAYBE", null);
		Reply noAppointment = ownerPost(CONSULTATIONS, Map.of("outcome", "SUITABLE"));
		Reply missing = recordOutcome(999_999_999L, "SUITABLE", null);

		assertThat(none.status()).isEqualTo(400);
		assertThat(fieldNames(body(none))).contains("outcome");
		assertThat(unknown.status()).isEqualTo(400);
		assertThat(noAppointment.status()).isEqualTo(400);
		assertThat(fieldNames(body(noAppointment))).contains("appointmentId");
		assertThat(missing.status()).isEqualTo(404);
		assertThat(statusOf(appointment)).isEqualTo("CONFIRMED");
	}

	@Test
	void notesMayBeUpToFourThousandCharactersAndAreTrimmed() throws Exception {
		Reply padded = recordOutcome(appointmentIn("CONFIRMED"), "SUITABLE", "  Fine  ");
		Reply exactly = recordOutcome(appointmentIn("CONFIRMED"), "SUITABLE", "a".repeat(4000));
		Reply over = recordOutcome(appointmentIn("CONFIRMED"), "SUITABLE", "a".repeat(4001));
		Reply blank = recordOutcome(appointmentIn("CONFIRMED"), "SUITABLE", "   ");

		assertThat(body(padded).get("notes").asString()).isEqualTo("Fine");
		assertThat(exactly.status()).isEqualTo(201);
		assertThat(over.status()).isEqualTo(400);
		assertThat(fieldNames(body(over))).contains("notes");
		assertThat(body(blank).has("notes")).isFalse();
	}

	// --- the owner's notes stay the owner's -------------------------------------------------------------------------

	@Test
	void theNotesAreNeverInWhatACustomerCanSee() throws Exception {
		String email = uniqueEmail();
		Session mine = loggedInCustomer("94771111111", email);
		long customer = jdbc.queryForObject("SELECT id FROM customers WHERE email = ?", Long.class, email);
		String ref = refNo();
		Instant start = freshDay();
		long appointment = insertAppointment(customer, ref, "CONSULTATION", consultationServiceId(), "CONFIRMED", start, start, plus(start, 30), staffId());
		recordOutcome(appointment, "SUITABLE", "Private clinical remark");

		assertThat(lookup(ref, "0771111111").body()).doesNotContain("Private clinical remark");
		assertThat(asCustomer(mine, "/api/v1/me/appointments").body()).doesNotContain("Private clinical remark");
		assertThat(eligibility(mine).body()).doesNotContain("Private clinical remark");
	}

	// --- revoking ----------------------------------------------------------------------------------------------------

	@Test
	void revokingAnOutcomeKeepsTheRecordAndTheReason() throws Exception {
		Account account = anAccount();
		long record = record(account.customerId(), "SUITABLE", 10);

		Reply reply = revoke(record, "  Skin condition changed  ");

		assertThat(reply.status()).isEqualTo(200);
		JsonNode revoked = body(reply);
		assertThat(revoked.get("id").asLong()).isEqualTo(record);
		assertThat(revoked.get("revoked").asBoolean()).isTrue();
		assertThat(revoked.get("revokedReason").asString()).isEqualTo("Skin condition changed");
		assertThat(jdbc.queryForObject("SELECT revoked FROM consultation_records WHERE id = ?", Boolean.class, record)).isTrue();
	}

	@Test
	void aReasonIsRequiredToRevokeAndHasALimit() throws Exception {
		Account account = anAccount();
		long record = record(account.customerId(), "SUITABLE", 10);

		Reply blank = revoke(record, "   ");
		Reply tooLong = revoke(record, "x".repeat(501));
		Reply none = http.patch(CONSULTATIONS + "/" + record + "/revoke", "{}", owner.headers());

		assertThat(blank.status()).isEqualTo(400);
		assertThat(fieldNames(body(blank))).contains("reason");
		assertThat(tooLong.status()).isEqualTo(400);
		assertThat(none.status()).isEqualTo(400);
		assertThat(revoke(record, "x".repeat(500)).status()).isEqualTo(200);
	}

	@Test
	void aRecordIsRevokedOnlyOnce() throws Exception {
		Account account = anAccount();
		long record = record(account.customerId(), "SUITABLE", 10);
		revoke(record, "First");

		Reply again = revoke(record, "Second");

		assertThat(again.status()).isEqualTo(409);
		assertThat(body(again).get("code").asString()).isEqualTo("ALREADY_REVOKED");
		assertThat(jdbc.queryForObject("SELECT revoked_reason FROM consultation_records WHERE id = ?", String.class, record)).isEqualTo("First");
	}

	@Test
	void aRecordThatDoesNotExistIs404AndAnIdThatIsNotANumberIs400() throws Exception {
		assertThat(revoke(999_999_999L, "x").status()).isEqualTo(404);
		assertThat(http.patch(CONSULTATIONS + "/abc/revoke", "{\"reason\":\"x\"}", owner.headers()).status()).isEqualTo(400);
	}

	// --- who may do it -----------------------------------------------------------------------------------------------

	@Test
	void withoutALoginTheAnswerIs401AndACustomerIs403() throws Exception {
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		long appointment = appointmentIn("CONFIRMED");
		Account account = anAccount();
		long record = record(account.customerId(), "SUITABLE", 10);
		String create = json.writeValueAsString(Map.of("appointmentId", appointment, "outcome", "SUITABLE"));
		String reason = json.writeValueAsString(Map.of("reason", "x"));

		assertThat(http.postWithCsrf(CONSULTATIONS, create).status()).isEqualTo(401);
		assertThat(http.post(CONSULTATIONS, create, customer.headers()).status()).isEqualTo(403);
		// A guest with a CSRF token (as the website's visitors have) is not logged in: 401, not the CSRF check's 403.
		String token = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");
		assertThat(http.patch(CONSULTATIONS + "/" + record + "/revoke", reason, "Cookie", "XSRF-TOKEN=" + token, "X-XSRF-TOKEN", token).status())
				.isEqualTo(401);
		assertThat(http.patch(CONSULTATIONS + "/" + record + "/revoke", reason, customer.headers()).status()).isEqualTo(403);
		assertThat(statusOf(appointment)).isEqualTo("CONFIRMED");
	}

}
