package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// GET /api/v1/me/eligibility and GET /admin/customers/{id}/eligibility (rule R1): whether a customer may request a treatment.
// The customer's most recent consultation record that has not been revoked decides. A later FOLLOW_UP or NOT_SUITABLE takes
// the access away until a new SUITABLE is recorded, and booking a consultation, whatever happens to it, never unlocks anything:
// only the owner's recorded outcome does.
class EligibilityTests extends GateTestBase {

	private JsonNode mine(Account account) throws Exception {
		Reply reply = eligibility(account.session());
		assertThat(reply.status()).isEqualTo(200);
		return body(reply);
	}

	private static void expect(JsonNode answer, boolean eligible, String reason) {
		assertThat(answer.get("eligible").asBoolean()).isEqualTo(eligible);
		if (reason == null) {
			assertThat(answer.get("reason").isNull()).isTrue();
		} else {
			assertThat(answer.get("reason").asString()).isEqualTo(reason);
		}
	}

	// --- the decision ------------------------------------------------------------------------------------------------

	@Test
	void aCustomerWithNoConsultationIsNotEligible() throws Exception {
		expect(mine(anAccount()), false, "NO_CONSULTATION");
	}

	@Test
	void aSuitableOutcomeMakesTheCustomerEligible() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "SUITABLE", 10);

		expect(mine(account), true, null);
	}

	@Test
	void notSuitableAndFollowUpAreNotEligibleAndSayWhy() throws Exception {
		Account notSuitable = anAccount();
		record(notSuitable.customerId(), "NOT_SUITABLE", 10);
		Account followUp = anAccount();
		record(followUp.customerId(), "FOLLOW_UP", 10);

		expect(mine(notSuitable), false, "NOT_SUITABLE");
		expect(mine(followUp), false, "FOLLOW_UP_NEEDED");
	}

	@Test
	void aRevokedOutcomeIsNotEligibleAndSaysRevoked() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "SUITABLE", 10, true);

		expect(mine(account), false, "REVOKED");
	}

	// The treatment page says when the consultation was recorded ("Consultation completed 28 Oct 2026"), so an eligible answer
	// carries the moment the owner recorded the suitable outcome that decided it. It is a date and nothing from the record.
	@Test
	void anEligibleAnswerSaysWhenTheOwnerRecordedTheSuitableOutcome() throws Exception {
		Account account = anAccount();
		long suitable = record(account.customerId(), "SUITABLE", 10);

		JsonNode answer = mine(account);

		assertThat(Instant.parse(answer.get("decidedAt").asString())).isEqualTo(createdAt(suitable));
	}

	@Test
	void theDateIsOfTheRecordThatDecidesNotAnEarlierOne() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "SUITABLE", 50);
		long newest = record(account.customerId(), "SUITABLE", 10);

		assertThat(Instant.parse(mine(account).get("decidedAt").asString())).isEqualTo(createdAt(newest));
	}

	@Test
	void whoIsNotEligibleIsGivenNoDate() throws Exception {
		Account none = anAccount();
		Account notSuitable = anAccount();
		record(notSuitable.customerId(), "NOT_SUITABLE", 10);
		Account followUp = anAccount();
		record(followUp.customerId(), "FOLLOW_UP", 10);
		Account revoked = anAccount();
		record(revoked.customerId(), "SUITABLE", 10, true);

		for (Account account : List.of(none, notSuitable, followUp, revoked)) {
			assertThat(mine(account).has("decidedAt")).isFalse();
		}
	}

	private Instant createdAt(long recordId) {
		return jdbc.queryForObject("SELECT created_at FROM consultation_records WHERE id = ?", java.sql.Timestamp.class, recordId)
				.toInstant();
	}

	@Test
	void aLaterFollowUpOrNotSuitableTakesTheAccessAwayUntilANewSuitable() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "SUITABLE", 50);
		expect(mine(account), true, null);

		record(account.customerId(), "FOLLOW_UP", 40);
		expect(mine(account), false, "FOLLOW_UP_NEEDED");

		record(account.customerId(), "SUITABLE", 30);
		expect(mine(account), true, null);

		record(account.customerId(), "NOT_SUITABLE", 20);
		expect(mine(account), false, "NOT_SUITABLE");

		record(account.customerId(), "SUITABLE", 10);
		expect(mine(account), true, null);
	}

	@Test
	void theMostRecentRecordDecidesWhateverOrderTheyWereMade() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "SUITABLE", 5);
		record(account.customerId(), "NOT_SUITABLE", 30);
		record(account.customerId(), "FOLLOW_UP", 60);

		expect(mine(account), true, null);
	}

	@Test
	void revokingTheNewestFallsBackToTheMostRecentOneThatIsNotRevoked() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "NOT_SUITABLE", 30);
		record(account.customerId(), "SUITABLE", 10, true);

		expect(mine(account), false, "NOT_SUITABLE");
	}

	@Test
	void revokingTheOnlyRecordsLeavesNothingToDecideAndSaysRevoked() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "SUITABLE", 30, true);
		record(account.customerId(), "SUITABLE", 10, true);

		expect(mine(account), false, "REVOKED");
	}

	@Test
	void revokingThroughTheOwnersEndpointTakesTheAccessAway() throws Exception {
		Account account = anAccount();
		long record = record(account.customerId(), "SUITABLE", 10);
		expect(mine(account), true, null);

		assertThat(revoke(record, "Skin condition changed").status()).isEqualTo(200);

		expect(mine(account), false, "REVOKED");
	}

	// --- booking a consultation unlocks nothing ----------------------------------------------------------------------

	@Test
	void aConsultationThatIsRequestedConfirmedOrCompletedWithNoOutcomeUnlocksNothing() throws Exception {
		Account account = anAccount();
		for (String status : List.of("REQUESTED", "CONFIRMED", "COMPLETED")) {
			Instant start = freshDay();
			boolean booked = !status.equals("REQUESTED");
			insertAppointment(account.customerId(), refNo(), "CONSULTATION", consultationServiceId(), status, start, booked ? start : null,
					booked ? plus(start, 30) : null, booked ? staffId() : null);
		}

		expect(mine(account), false, "NO_CONSULTATION");
	}

	@Test
	void anotherCustomersOutcomeDoesNotCount() throws Exception {
		Account other = anAccount();
		record(other.customerId(), "SUITABLE", 10);

		expect(mine(anAccount()), false, "NO_CONSULTATION");
	}

	// --- what the customer is shown ---------------------------------------------------------------------------------

	@Test
	void theAnswerHasTheCategoryOnlyNeverTheOwnersNotes() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "NOT_SUITABLE", 10);

		Reply reply = eligibility(account.session());

		List<String> keys = new ArrayList<>();
		body(reply).propertyNames().forEach(keys::add);
		assertThat(keys).containsExactlyInAnyOrder("eligible", "reason");
		assertThat(reply.body()).doesNotContain("private assessment");
	}

	// --- who may ask -------------------------------------------------------------------------------------------------

	@Test
	void withoutALoginTheAnswerIs401AndAnOwnerIs403() throws Exception {
		Session owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);

		assertThat(http.get(ELIGIBILITY).status()).isEqualTo(401);
		assertThat(asCustomer(owner, ELIGIBILITY).status()).isEqualTo(403);
	}

	@Test
	void anAccountSwitchedOffAfterLoginIs401() throws Exception {
		Account account = anAccount();
		long userId = body(http.get("/api/v1/auth/me", account.session().headers())).get("userId").asLong();
		jdbc.update("UPDATE users SET enabled = false WHERE id = ?", userId);

		assertThat(eligibility(account.session()).status()).isEqualTo(401);
	}

	@Test
	void anAccountWithNoCustomerRecordIsSimplyNotEligible() throws Exception {
		Session session = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		JsonNode answer = body(eligibility(session));

		expect(answer, false, "NO_CONSULTATION");
	}

	// --- the owner's view of one customer -----------------------------------------------------------------------------

	@Test
	void theOwnerSeesTheDecidingRecordWithItsNotes() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "NOT_SUITABLE", 30);
		long deciding = record(account.customerId(), "SUITABLE", 10);

		Reply reply = ownerGet("/api/v1/admin/customers/" + account.customerId() + "/eligibility");

		assertThat(reply.status()).isEqualTo(200);
		JsonNode answer = body(reply);
		assertThat(answer.get("customerId").asLong()).isEqualTo(account.customerId());
		expect(answer, true, null);
		assertThat(answer.get("decidingRecord").get("id").asLong()).isEqualTo(deciding);
		assertThat(answer.get("decidingRecord").get("outcome").asString()).isEqualTo("SUITABLE");
		assertThat(answer.get("decidingRecord").get("notes").asString()).contains("private assessment");
		assertThat(answer.get("decidingRecord").get("revoked").asBoolean()).isFalse();
	}

	@Test
	void ACustomerWithNoRecordHasNoDecidingRecordAndAGuestCanBeLookedUp() throws Exception {
		long guest = insertCustomer("94779990000", uniqueEmail());

		JsonNode answer = body(ownerGet("/api/v1/admin/customers/" + guest + "/eligibility"));

		expect(answer, false, "NO_CONSULTATION");
		assertThat(answer.has("decidingRecord")).isFalse();
	}

	@Test
	void whenEveryRecordIsRevokedTheOwnerSeesTheLatestOneAsTheLastWord() throws Exception {
		Account account = anAccount();
		long latest = record(account.customerId(), "SUITABLE", 10, true);
		record(account.customerId(), "SUITABLE", 30, true);

		JsonNode answer = body(ownerGet("/api/v1/admin/customers/" + account.customerId() + "/eligibility"));

		expect(answer, false, "REVOKED");
		assertThat(answer.get("decidingRecord").get("id").asLong()).isEqualTo(latest);
		assertThat(answer.get("decidingRecord").get("revoked").asBoolean()).isTrue();
	}

	@Test
	void aCustomerThatDoesNotExistIs404AndTheOwnerAreasAreClosedToOthers() throws Exception {
		Account account = anAccount();
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		String path = "/api/v1/admin/customers/" + account.customerId() + "/eligibility";

		assertThat(ownerGet("/api/v1/admin/customers/999999999/eligibility").status()).isEqualTo(404);
		assertThat(ownerGet("/api/v1/admin/customers/abc/eligibility").status()).isEqualTo(400);
		assertThat(http.get(path).status()).isEqualTo(401);
		assertThat(http.get(path, customer.headers()).status()).isEqualTo(403);
	}

}
