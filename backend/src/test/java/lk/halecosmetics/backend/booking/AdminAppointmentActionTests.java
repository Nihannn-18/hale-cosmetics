package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// The owner's five actions on an appointment: confirm, reject, reschedule, cancel and complete. Only Confirm books it
// (rule R2). An action the lifecycle does not allow is 409 INVALID_STATUS_TRANSITION and changes nothing. The clash check
// (rule R3) has its own class.
class AdminAppointmentActionTests extends AdminBookingTestBase {

	// What the lifecycle allows, written out again here so a mistake in the main code cannot hide itself.
	private static boolean allowed(String status, String action) {
		return switch (status) {
			case "REQUESTED" -> List.of("confirm", "reject", "cancel").contains(action);
			case "CONFIRMED" -> List.of("reschedule", "complete", "cancel").contains(action);
			default -> false;
		};
	}

	// A body that is valid for the action, so a refusal can only be the lifecycle's.
	private Object validBody(String action) {
		return switch (action) {
			case "confirm" -> Map.of();
			case "reject", "cancel" -> Map.of("reason", "Not possible at that time");
			case "reschedule" -> halfHourOnANewDay();
			default -> Map.of();
		};
	}

	private static Map<String, Object> halfHourOnANewDay() {
		Instant start = freshDay();
		return slot(start, plus(start, 30));
	}

	private static Instant instantOf(JsonNode node, String field) {
		return Instant.parse(node.get(field).asString());
	}

	// --- the lifecycle, every pair -----------------------------------------------------------------------------------

	@Test
	void everyStatusAndActionIsAllowedOrRefusedExactlyAsTheLifecycleSays() throws Exception {
		for (String status : List.of("REQUESTED", "CONFIRMED", "COMPLETED", "REJECTED", "CANCELLED")) {
			for (String action : List.of("confirm", "reject", "reschedule", "cancel", "complete")) {
				long id = appointmentIn(status);

				Reply reply = act(id, action, validBody(action));

				if (allowed(status, action)) {
					assertThat(reply.status()).as(status + " " + action).isEqualTo(200);
				} else {
					assertThat(reply.status()).as(status + " " + action).isEqualTo(409);
					assertThat(body(reply).get("code").asString()).isEqualTo(INVALID);
					assertThat(statusOf(id)).as("unchanged " + status + " " + action).isEqualTo(status);
				}
			}
		}
	}

	@Test
	void aRefusedActionSaysWhatTheAppointmentIsAndWhatWasTried() throws Exception {
		long rejected = appointmentIn("REJECTED");
		long requested = appointmentIn("REQUESTED");

		assertThat(body(confirm(rejected, Map.of())).get("message").asString())
				.isEqualTo("An appointment that is rejected cannot be confirmed.");
		assertThat(body(complete(requested)).get("message").asString()).isEqualTo("An appointment that is requested cannot be completed.");
	}

	// --- confirm: the only thing that books (rule R2) ---------------------------------------------------------------

	@Test
	void confirmingWithNoDetailsBooksTheTimeThatWasAskedForOnTheDefaultStaffForTheServicesDuration() throws Exception {
		Instant asked = freshDay();
		long id = requestFor(asked);

		Reply reply = confirm(id, Map.of());

		assertThat(reply.status()).isEqualTo(200);
		JsonNode confirmed = body(reply);
		assertThat(confirmed.get("status").asString()).isEqualTo("CONFIRMED");
		assertThat(instantOf(confirmed, "confirmedStart")).isEqualTo(asked);
		assertThat(instantOf(confirmed, "confirmedEnd")).isEqualTo(asked.plus(durationOf(consultationServiceId()), ChronoUnit.MINUTES));
		assertThat(confirmed.get("resource").get("id").asLong()).isEqualTo(staffId());
		assertThat(confirmed.get("resource").get("type").asString()).isEqualTo("STAFF");
		Map<String, Object> saved = row(id);
		assertThat(saved.get("status")).isEqualTo("CONFIRMED");
		assertThat(saved.get("resource_id")).isEqualTo(staffId());
	}

	@Test
	void aTreatmentIsBookedForTheLengthOfItsService() throws Exception {
		Instant asked = freshDay();
		long id = treatmentRequestFor(asked);
		long service = jdbc.queryForObject("SELECT service_id FROM appointments WHERE id = ?", Long.class, id);

		JsonNode confirmed = body(confirm(id, Map.of()));

		assertThat(instantOf(confirmed, "confirmedEnd")).isEqualTo(asked.plus(durationOf(service), ChronoUnit.MINUTES));
		assertThat(durationOf(service)).isNotEqualTo(30);
	}

	@Test
	void aRequestWithNoServiceIsBookedForHalfAnHour() throws Exception {
		Instant asked = freshDay();
		long id = insertAppointment(insertCustomer("94771234567", uniqueEmail()), refNo(), "CONSULTATION", null, "REQUESTED", asked, null, null, null);

		JsonNode confirmed = body(confirm(id, Map.of()));

		assertThat(instantOf(confirmed, "confirmedEnd")).isEqualTo(plus(asked, 30));
	}

	@Test
	void theOwnerMayChooseTheTimeTheEndAndTheResource() throws Exception {
		long id = requested();
		long room = jdbc.queryForObject("SELECT id FROM resources WHERE type = 'ROOM' AND name NOT LIKE 'Zz Test%' ORDER BY id LIMIT 1", Long.class);
		Instant start = freshDay();

		JsonNode confirmed = body(confirm(id, slot(plus(start, 90), plus(start, 150), room)));

		assertThat(instantOf(confirmed, "confirmedStart")).isEqualTo(plus(start, 90));
		assertThat(instantOf(confirmed, "confirmedEnd")).isEqualTo(plus(start, 150));
		assertThat(confirmed.get("resource").get("id").asLong()).isEqualTo(room);
	}

	@Test
	void theCustomerSeesTheConfirmedTimeWhenTheyLookTheirRequestUp() throws Exception {
		String email = uniqueEmail();
		String ref = refNoOf(request(consultationBody(email)));
		long id = jdbc.queryForObject("SELECT id FROM appointments WHERE ref_no = ?", Long.class, ref);
		Instant start = freshDay();

		assertThat(confirm(id, slot(start, plus(start, 45))).status()).isEqualTo(200);

		JsonNode seen = body(lookup(ref, "0771234567"));
		assertThat(seen.get("status").asString()).isEqualTo("CONFIRMED");
		assertThat(seen.get("confirmedStart").asString()).isEqualTo(start.toString());
		assertThat(seen.get("message").asString()).isEqualTo("Your appointment is confirmed.");
	}

	@Test
	void theEndMustBeAfterTheStartAndTheStartInTheFuture() throws Exception {
		long id = requested();
		Instant start = freshDay();

		Reply noLength = confirm(id, slot(start, start));
		Reply backwards = confirm(id, slot(start, plus(start, -30)));
		Reply past = confirm(id, slot(Instant.now().minus(2, ChronoUnit.HOURS), Instant.now().minus(1, ChronoUnit.HOURS)));

		assertThat(noLength.status()).isEqualTo(400);
		assertThat(fieldNames(body(noLength))).contains("end");
		assertThat(backwards.status()).isEqualTo(400);
		assertThat(fieldNames(body(past))).contains("start");
		assertThat(statusOf(id)).isEqualTo("REQUESTED");
	}

	@Test
	void withNothingSentARequestWhoseTimeHasPassedNeedsANewTime() throws Exception {
		long id = requestFor(Instant.now().minus(3, ChronoUnit.HOURS));

		Reply reply = confirm(id, Map.of());

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("start");
		assertThat(confirm(id, halfHourOnANewDay()).status()).isEqualTo(200);
	}

	@Test
	void aResourceThatDoesNotExistOrIsSwitchedOffIsRefused() throws Exception {
		long id = requested();
		long off = insertResource("Zz Test Retired Room", "ROOM");
		jdbc.update("UPDATE resources SET active = false WHERE id = ?", off);
		Instant start = freshDay();

		Reply unknown = confirm(id, slot(start, plus(start, 30), 999_999_999L));
		Reply switchedOff = confirm(id, slot(start, plus(start, 30), off));

		assertThat(unknown.status()).isEqualTo(400);
		assertThat(fieldNames(body(unknown))).contains("resourceId");
		assertThat(switchedOff.status()).isEqualTo(400);
		assertThat(statusOf(id)).isEqualTo("REQUESTED");
	}

	@Test
	void withNoActiveStaffAndNoResourceChosenTheOwnerIsToldToChooseOne() throws Exception {
		long id = requested();
		jdbc.update("UPDATE resources SET active = false WHERE type = 'STAFF'");
		try {
			Reply reply = confirm(id, Map.of());

			assertThat(reply.status()).isEqualTo(400);
			assertThat(fieldNames(body(reply))).contains("resourceId");
		} finally {
			jdbc.update("UPDATE resources SET active = true WHERE type = 'STAFF' AND name NOT LIKE 'Zz Test%'");
		}
	}

	@Test
	void aBodyIsNotNeededToConfirm() throws Exception {
		long id = requested();

		Reply reply = http.post(ADMIN + "/" + id + "/confirm", "", owner.headers());

		assertThat(reply.status()).isEqualTo(200);
	}

	// --- reject and cancel keep the owner's reason ---------------------------------------------------------------

	@Test
	void rejectingARequestKeepsTheReasonAndTheCustomerIsNotShownIt() throws Exception {
		String ref = refNoOf(request(consultationBody(uniqueEmail())));
		long id = jdbc.queryForObject("SELECT id FROM appointments WHERE ref_no = ?", Long.class, ref);

		Reply reply = reject(id, "  The owner is away that week  ");

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply).get("status").asString()).isEqualTo("REJECTED");
		assertThat(body(reply).get("decisionReason").asString()).isEqualTo("The owner is away that week");
		assertThat(row(id).get("decision_reason")).isEqualTo("The owner is away that week");
		Reply seen = lookup(ref, "0771234567");
		assertThat(body(seen).get("status").asString()).isEqualTo("REJECTED");
		assertThat(seen.body()).doesNotContain("away");
	}

	@Test
	void aReasonIsRequiredToRejectOrCancelAndHasALimit() throws Exception {
		for (String action : List.of("reject", "cancel")) {
			long id = action.equals("reject") ? requested() : confirmed();

			Reply blank = act(id, action, Map.of("reason", "   "));
			Reply missing = act(id, action, Map.of());
			Reply tooLong = act(id, action, Map.of("reason", "x".repeat(501)));
			Reply atTheLimit = act(id, action, Map.of("reason", "x".repeat(500)));

			assertThat(blank.status()).as(action + " blank").isEqualTo(400);
			assertThat(fieldNames(body(blank))).contains("reason");
			assertThat(missing.status()).as(action + " missing").isEqualTo(400);
			assertThat(tooLong.status()).as(action + " too long").isEqualTo(400);
			assertThat(atTheLimit.status()).as(action + " at the limit").isEqualTo(200);
		}
	}

	@Test
	void cancellingAConfirmedAppointmentGivesItsTimeAndResourceBack() throws Exception {
		String ref = refNo();
		Instant start = freshDay();
		long id = insertAppointment(insertCustomer("94771234567", uniqueEmail()), ref, "CONSULTATION", consultationServiceId(), "CONFIRMED", start,
				start, plus(start, 30), staffId());

		Reply reply = cancel(id, "Customer called to cancel");

		assertThat(reply.status()).isEqualTo(200);
		JsonNode cancelled = body(reply);
		assertThat(cancelled.get("status").asString()).isEqualTo("CANCELLED");
		assertThat(cancelled.has("confirmedStart")).isFalse();
		assertThat(cancelled.has("resource")).isFalse();
		Map<String, Object> saved = row(id);
		assertThat(saved.get("confirmed_start")).isNull();
		assertThat(saved.get("confirmed_end")).isNull();
		assertThat(saved.get("resource_id")).isNull();
		assertThat(saved.get("decision_reason")).isEqualTo("Customer called to cancel");
		assertThat(body(lookup(ref, "0771234567")).has("confirmedStart")).isFalse();
	}

	@Test
	void cancellingARequestNeedsNoTimeToGiveBack() throws Exception {
		long id = requested();

		assertThat(cancel(id, "Customer asked").status()).isEqualTo(200);
		assertThat(statusOf(id)).isEqualTo("CANCELLED");
	}

	// --- reschedule: an action, the appointment stays CONFIRMED ---------------------------------------------------

	@Test
	void reschedulingMovesTheTimeAndTheAppointmentStaysConfirmed() throws Exception {
		Instant start = freshDay();
		long id = confirmedAt(start, plus(start, 30));
		Instant later = freshDay();

		Reply reply = reschedule(id, slot(later, plus(later, 60)));

		assertThat(reply.status()).isEqualTo(200);
		JsonNode moved = body(reply);
		assertThat(moved.get("status").asString()).isEqualTo("CONFIRMED");
		assertThat(instantOf(moved, "confirmedStart")).isEqualTo(later);
		assertThat(instantOf(moved, "confirmedEnd")).isEqualTo(plus(later, 60));
		assertThat(moved.get("resource").get("id").asLong()).isEqualTo(staffId());
		assertThat(statusOf(id)).isEqualTo("CONFIRMED");
	}

	@Test
	void reschedulingKeepsTheResourceUnlessAnotherIsChosen() throws Exception {
		long room = jdbc.queryForObject("SELECT id FROM resources WHERE type = 'ROOM' AND name NOT LIKE 'Zz Test%' ORDER BY id LIMIT 1", Long.class);
		Instant start = freshDay();
		long id = confirmedAt(start, plus(start, 30), room);
		Instant later = freshDay();

		JsonNode kept = body(reschedule(id, slot(later, plus(later, 30))));
		Instant evenLater = freshDay();
		JsonNode changed = body(reschedule(id, slot(evenLater, plus(evenLater, 30), staffId())));

		assertThat(kept.get("resource").get("id").asLong()).isEqualTo(room);
		assertThat(changed.get("resource").get("id").asLong()).isEqualTo(staffId());
	}

	@Test
	void aNewTimeIsRequiredToReschedule() throws Exception {
		long id = confirmed();

		Reply reply = reschedule(id, Map.of());

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("start");
	}

	@Test
	void withNoEndTheAppointmentKeepsItsLengthWhenRescheduled() throws Exception {
		Instant start = freshDay();
		long id = confirmedAt(start, plus(start, 30));
		Instant later = freshDay();
		Map<String, Object> onlyStart = new LinkedHashMap<>();
		onlyStart.put("start", later.toString());

		JsonNode moved = body(reschedule(id, onlyStart));

		assertThat(instantOf(moved, "confirmedStart")).isEqualTo(later);
		assertThat(instantOf(moved, "confirmedEnd")).isEqualTo(plus(later, durationOf(consultationServiceId())));
	}

	// --- complete -------------------------------------------------------------------------------------------------

	@Test
	void completingAConfirmedAppointmentKeepsItsTime() throws Exception {
		long id = confirmed();

		Reply reply = complete(id);

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply).get("status").asString()).isEqualTo("COMPLETED");
		assertThat(row(id).get("confirmed_start")).isNotNull();
		assertThat(row(id).get("resource_id")).isNotNull();
	}

	// --- what the answer says to do next ---------------------------------------------------------------------------

	@Test
	void theAnswerListsWhatMayBeDoneNext() throws Exception {
		long id = requested();

		JsonNode afterConfirm = body(confirm(id, Map.of()));
		assertThat(strings(afterConfirm.get("actions"))).containsExactly("RESCHEDULE", "COMPLETE", "CANCEL");
		JsonNode afterComplete = body(complete(id));
		assertThat(afterComplete.get("actions")).isEmpty();
	}

	private static List<String> strings(JsonNode array) {
		java.util.ArrayList<String> values = new java.util.ArrayList<>();
		array.forEach(value -> values.add(value.asString()));
		return values;
	}

	// --- who may do it --------------------------------------------------------------------------------------------

	@Test
	void withoutALoginTheAnswerIs401AndACustomerIs403ForEveryAction() throws Exception {
		long id = requested();
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		for (String action : List.of("confirm", "reject", "reschedule", "cancel", "complete")) {
			String path = ADMIN + "/" + id + "/" + action;
			assertThat(http.postWithCsrf(path, "{}").status()).as(action + " guest").isEqualTo(401);
			assertThat(http.post(path, "{}", customer.headers()).status()).as(action + " customer").isEqualTo(403);
		}
		assertThat(statusOf(id)).isEqualTo("REQUESTED");
	}

	@Test
	void anAppointmentThatDoesNotExistIs404AndAnIdThatIsNotANumberIs400() throws Exception {
		Reply missing = confirm(999_999_999L, Map.of());
		Reply notANumber = ownerPost(ADMIN + "/abc/confirm", Map.of());

		assertThat(missing.status()).isEqualTo(404);
		assertThat(body(missing).get("code").asString()).isEqualTo("NOT_FOUND");
		assertThat(notANumber.status()).isEqualTo(400);
	}

}
