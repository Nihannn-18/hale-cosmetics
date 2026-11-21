package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// POST /api/v1/appointments/treatment: rule R1, the consultation gate. A treatment can only be requested by a logged-in
// customer whose most recent non-revoked consultation record says SUITABLE, recorded by the owner. Anyone else is refused
// with 409 TREATMENT_REQUIRES_CONSULTATION and nothing is saved. Once through the gate, the request is still only a request
// (rule R2): REQUESTED, with no time booked.
class TreatmentRequestTests extends GateTestBase {

	private static List<String> keys(JsonNode node) {
		List<String> keys = new ArrayList<>();
		node.propertyNames().forEach(keys::add);
		return keys;
	}

	private Account accountWith(Consumer<Account> records) throws Exception {
		Account account = anAccount();
		records.accept(account);
		return account;
	}

	private void assertRefused(Account account) throws Exception {
		long before = appointmentsOf(account.customerId());

		Reply reply = requestTreatment(account.session(), treatmentBody());

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo(TREATMENT_GATE);
		assertThat(appointmentsOf(account.customerId())).as("nothing was saved").isEqualTo(before);
	}

	private void assertAccepted(Account account) throws Exception {
		Reply reply = requestTreatment(account.session(), treatmentBody());

		assertThat(reply.status()).as(reply.body()).isEqualTo(201);
	}

	// --- rule R1, every case ---------------------------------------------------------------------------------------

	@Test
	void aCustomerWithNoConsultationRecordIsRefused() throws Exception {
		assertRefused(anAccount());
	}

	@Test
	void aSuitableOutcomeLetsTheRequestThrough() throws Exception {
		assertAccepted(accountWith(account -> record(account.customerId(), "SUITABLE", 10)));
	}

	@Test
	void notSuitableFollowUpAndRevokedAreRefused() throws Exception {
		assertRefused(accountWith(account -> record(account.customerId(), "NOT_SUITABLE", 10)));
		assertRefused(accountWith(account -> record(account.customerId(), "FOLLOW_UP", 10)));
		assertRefused(accountWith(account -> record(account.customerId(), "SUITABLE", 10, true)));
	}

	@Test
	void aLaterFollowUpOrNotSuitableAfterASuitableIsRefusedUntilANewSuitable() throws Exception {
		Account afterFollowUp = accountWith(account -> {
			record(account.customerId(), "SUITABLE", 50);
			record(account.customerId(), "FOLLOW_UP", 40);
		});
		Account afterNotSuitable = accountWith(account -> {
			record(account.customerId(), "SUITABLE", 50);
			record(account.customerId(), "NOT_SUITABLE", 40);
		});

		assertRefused(afterFollowUp);
		assertRefused(afterNotSuitable);

		record(afterFollowUp.customerId(), "SUITABLE", 10);
		record(afterNotSuitable.customerId(), "SUITABLE", 10);
		assertAccepted(afterFollowUp);
		assertAccepted(afterNotSuitable);
	}

	@Test
	void anEarlierNotSuitableDoesNotMatterOnceThereIsALaterSuitable() throws Exception {
		assertAccepted(accountWith(account -> {
			record(account.customerId(), "NOT_SUITABLE", 40);
			record(account.customerId(), "SUITABLE", 10);
		}));
	}

	@Test
	void revokingTheOwnersOutcomeThroughTheApiClosesTheGate() throws Exception {
		Account account = eligibleAccount();
		long deciding = jdbc.queryForObject("SELECT id FROM consultation_records WHERE customer_id = ?", Long.class, account.customerId());
		assertAccepted(account);

		assertThat(revoke(deciding, "Skin condition changed").status()).isEqualTo(200);

		assertRefused(account);
	}

	@Test
	void bookingAConsultationNeverUnlocksATreatment() throws Exception {
		Account account = anAccount();
		for (String status : List.of("REQUESTED", "CONFIRMED", "COMPLETED")) {
			Instant start = freshDay();
			boolean booked = !status.equals("REQUESTED");
			insertAppointment(account.customerId(), refNo(), "CONSULTATION", consultationServiceId(), status, start, booked ? start : null,
					booked ? plus(start, 30) : null, booked ? staffId() : null);
		}

		assertRefused(account);
	}

	@Test
	void theRefusalSaysWhatToDoNextForEachReason() throws Exception {
		Account none = anAccount();
		Account notSuitable = accountWith(account -> record(account.customerId(), "NOT_SUITABLE", 10));
		Account followUp = accountWith(account -> record(account.customerId(), "FOLLOW_UP", 10));
		Account revoked = accountWith(account -> record(account.customerId(), "SUITABLE", 10, true));

		assertThat(message(none)).isEqualTo("You need a consultation before a treatment can be requested.");
		assertThat(message(notSuitable)).isEqualTo("After your consultation this treatment was not found suitable. Please contact us to talk it through.");
		assertThat(message(followUp)).isEqualTo("You need another consultation before a treatment can be requested.");
		assertThat(message(revoked)).isEqualTo("You need a new consultation before a treatment can be requested.");
	}

	private String message(Account account) throws Exception {
		return body(requestTreatment(account.session(), treatmentBody())).get("message").asString();
	}

	@Test
	void oneSuitableOutcomeUnlocksEveryActiveTreatment() throws Exception {
		Account account = eligibleAccount();
		List<Long> treatments = jdbc.queryForList("SELECT id FROM services WHERE kind = 'TREATMENT' AND active ORDER BY id", Long.class);

		assertThat(treatments).hasSizeGreaterThanOrEqualTo(3);
		for (long treatment : treatments) {
			assertThat(requestTreatment(account.session(), treatmentBody(treatment)).status()).as("treatment " + treatment).isEqualTo(201);
		}
	}

	// --- who may ask -------------------------------------------------------------------------------------------------

	@Test
	void aGuestNeedsToLogInAndTheOwnerIsRefused() throws Exception {
		Session owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);
		String body = json.writeValueAsString(treatmentBody());

		assertThat(http.postWithCsrf(TREATMENT, body).status()).isEqualTo(401);
		assertThat(http.post(TREATMENT, body, owner.headers()).status()).isEqualTo(403);
	}

	@Test
	void anAccountSwitchedOffAfterLoginIs401() throws Exception {
		Account account = eligibleAccount();
		long userId = body(http.get("/api/v1/auth/me", account.session().headers())).get("userId").asLong();
		jdbc.update("UPDATE users SET enabled = false WHERE id = ?", userId);

		assertThat(requestTreatment(account.session(), treatmentBody()).status()).isEqualTo(401);
	}

	@Test
	void anAccountWithNoCustomerRecordIsRefusedByTheGate() throws Exception {
		Session session = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		Reply reply = requestTreatment(session, treatmentBody());

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo(TREATMENT_GATE);
	}

	@Test
	void aRequestWithoutTheCsrfTokenIsRefused() throws Exception {
		Account account = eligibleAccount();

		Reply reply = http.post(TREATMENT, json.writeValueAsString(treatmentBody()), "Cookie", account.session().headers()[1]);

		assertThat(reply.status()).isEqualTo(403);
		assertThat(appointmentsOf(account.customerId())).isEqualTo(1);
	}

	// --- through the gate: still only a request (rule R2) -----------------------------------------------------------

	@Test
	void anAcceptedRequestIsATreatmentRequestForThatCustomerAndNothingIsBooked() throws Exception {
		Account account = eligibleAccount();
		long service = treatmentServiceId();
		Map<String, Object> request = treatmentBody(service);

		Reply reply = requestTreatment(account.session(), request);

		assertThat(reply.status()).isEqualTo(201);
		JsonNode created = body(reply);
		assertThat(created.get("refNo").asString()).matches("BKG-\\d{6}");
		assertThat(created.get("type").asString()).isEqualTo("TREATMENT");
		assertThat(created.get("status").asString()).isEqualTo("REQUESTED");
		assertThat(created.get("serviceName").asString()).isEqualTo(jdbc.queryForObject("SELECT name FROM services WHERE id = ?", String.class, service));
		assertThat(Instant.parse(created.get("requestedStart").asString())).isEqualTo(Instant.parse((String) request.get("requestedStart")));
		assertThat(created.get("message").asString()).isEqualTo("Your request is pending. We will confirm it with you.");
		assertThat(keys(created)).containsExactlyInAnyOrder("refNo", "type", "status", "serviceName", "requestedStart", "message", "createdAt");
		Map<String, Object> row = appointmentRow(created.get("refNo").asString());
		assertThat(row.get("customer_id")).isEqualTo(account.customerId());
		assertThat(row.get("type")).isEqualTo("TREATMENT");
		assertThat(row.get("service_id")).isEqualTo(service);
		assertThat(row.get("status")).isEqualTo("REQUESTED");
		assertThat(row.get("confirmed_start")).isNull();
		assertThat(row.get("resource_id")).isNull();
		assertThat(row.get("notes")).isEqualTo("Hydrating, please");
	}

	@Test
	void nothingTheCustomerSendsCanBookItOrChangeItsType() throws Exception {
		Account account = eligibleAccount();
		Map<String, Object> request = treatmentBody();
		request.put("status", "CONFIRMED");
		request.put("type", "CONSULTATION");
		request.put("confirmedStart", inDays(9).toString());
		request.put("resourceId", staffId());
		request.put("refNo", "BKG-000001");

		Reply reply = requestTreatment(account.session(), request);

		assertThat(reply.status()).isEqualTo(201);
		Map<String, Object> row = appointmentRow(body(reply).get("refNo").asString());
		assertThat(row.get("status")).isEqualTo("REQUESTED");
		assertThat(row.get("type")).isEqualTo("TREATMENT");
		assertThat(row.get("confirmed_start")).isNull();
		assertThat(row.get("resource_id")).isNull();
		assertThat(row.get("ref_no")).isNotEqualTo("BKG-000001");
	}

	@Test
	void theWholeJourneyFromConsultationToATreatmentTheOwnerConfirms() throws Exception {
		Account account = anAccount();
		// 1. the customer requests a consultation, and it unlocks nothing
		String consultationRef = refNoOf(requestAs(account.session(), consultationBody(uniqueEmail())));
		long consultation = jdbc.queryForObject("SELECT id FROM appointments WHERE ref_no = ?", Long.class, consultationRef);
		assertRefused(account);
		// 2. the owner confirms it, and it still unlocks nothing
		assertThat(confirm(consultation, Map.of()).status()).isEqualTo(200);
		assertRefused(account);
		// 3. the owner records SUITABLE (which also completes the consultation)
		assertThat(recordOutcome(consultation, "SUITABLE", "No contraindications").status()).isEqualTo(201);
		assertThat(statusOf(consultation)).isEqualTo("COMPLETED");
		// 4. now the treatment request goes through, as a request
		Reply treatment = requestTreatment(account.session(), treatmentBody());
		assertThat(treatment.status()).isEqualTo(201);
		long id = jdbc.queryForObject("SELECT id FROM appointments WHERE ref_no = ?", Long.class, body(treatment).get("refNo").asString());
		// 5. the owner confirms it (with the clash check) and completes it
		Instant start = freshDay();
		assertThat(confirm(id, slot(start, plus(start, 60))).status()).isEqualTo(200);
		assertThat(complete(id).status()).isEqualTo(200);
		assertThat(statusOf(id)).isEqualTo("COMPLETED");
	}

	// --- the body ----------------------------------------------------------------------------------------------------

	@Test
	void theServiceMustBeAnActiveTreatment() throws Exception {
		Account account = eligibleAccount();
		long off = insertService("Zz Test Retired Facial", "TREATMENT", false);
		Map<String, Object> noService = treatmentBody();
		noService.remove("serviceId");

		Reply none = requestTreatment(account.session(), noService);
		Reply consultation = requestTreatment(account.session(), treatmentBody(consultationServiceId()));
		Reply unknown = requestTreatment(account.session(), treatmentBody(999_999_999L));
		Reply switchedOff = requestTreatment(account.session(), treatmentBody(off));

		assertThat(none.status()).isEqualTo(400);
		assertThat(fieldNames(body(none))).contains("serviceId");
		for (Reply reply : List.of(consultation, unknown, switchedOff)) {
			assertThat(reply.status()).isEqualTo(400);
			assertThat(fieldNames(body(reply))).contains("serviceId");
		}
		assertThat(appointmentsOf(account.customerId())).isEqualTo(1);
	}

	@Test
	void theTimeMustBeInTheFutureWithinAYearAndGiven() throws Exception {
		Account account = eligibleAccount();
		Map<String, Object> missing = treatmentBody();
		missing.remove("requestedStart");
		Map<String, Object> past = treatmentBody();
		past.put("requestedStart", Instant.now().minus(1, ChronoUnit.HOURS).toString());
		Map<String, Object> far = treatmentBody();
		far.put("requestedStart", Instant.now().plus(367, ChronoUnit.DAYS).toString());
		Map<String, Object> nearEnough = treatmentBody();
		nearEnough.put("requestedStart", Instant.now().plus(360, ChronoUnit.DAYS).toString());

		assertThat(fieldNames(body(requestTreatment(account.session(), missing)))).contains("requestedStart");
		assertThat(fieldNames(body(requestTreatment(account.session(), past)))).contains("requestedStart");
		assertThat(fieldNames(body(requestTreatment(account.session(), far)))).contains("requestedStart");
		assertThat(requestTreatment(account.session(), nearEnough).status()).isEqualTo(201);
	}

	@Test
	void notesAreTrimmedBlankMeansNoneAndTheLimitIsAThousand() throws Exception {
		Account account = eligibleAccount();
		Map<String, Object> padded = treatmentBody();
		padded.put("notes", "  Dry skin  ");
		Map<String, Object> blank = treatmentBody();
		blank.put("notes", "   ");
		Map<String, Object> over = treatmentBody();
		over.put("notes", "a".repeat(1001));
		Map<String, Object> exactly = treatmentBody();
		exactly.put("notes", "a".repeat(1000));

		assertThat(appointmentRow(refNoOf(requestTreatment(account.session(), padded))).get("notes")).isEqualTo("Dry skin");
		assertThat(appointmentRow(refNoOf(requestTreatment(account.session(), blank))).get("notes")).isNull();
		assertThat(requestTreatment(account.session(), over).status()).isEqualTo(400);
		assertThat(requestTreatment(account.session(), exactly).status()).isEqualTo(201);
	}

	@Test
	void aBadBodyIsRefusedBeforeTheGateAndSavesNothing() throws Exception {
		Account account = anAccount();
		Map<String, Object> bad = treatmentBody();
		bad.remove("requestedStart");

		Reply reply = requestTreatment(account.session(), bad);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(appointmentsOf(account.customerId())).isZero();
	}

}
