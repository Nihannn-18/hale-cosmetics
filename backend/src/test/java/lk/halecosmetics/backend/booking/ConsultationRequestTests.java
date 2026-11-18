package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// POST /api/v1/appointments/consultation over real HTTP: a guest or a logged-in customer asks for a consultation. It is
// only a request (rule R2): nothing is booked, there is no clash check, and nothing the customer sends can make it
// anything but REQUESTED. And it is only ever a consultation: a treatment goes through the gate (rule R1), never here.
class ConsultationRequestTests extends BookingTestBase {

	private static List<String> keys(JsonNode node) {
		List<String> keys = new ArrayList<>();
		node.propertyNames().forEach(keys::add);
		return keys;
	}

	// --- rule R2: a request is not a booking -------------------------------------------------------------------------

	@Test
	void aGuestRequestIsSavedAsARequestAndNothingIsBookedYet() throws Exception {
		String email = uniqueEmail();
		Map<String, Object> body = consultationBody(email);

		Reply reply = request(body);

		assertThat(reply.status()).isEqualTo(201);
		JsonNode created = body(reply);
		assertThat(created.get("refNo").asString()).matches("BKG-\\d{6}");
		assertThat(created.get("type").asString()).isEqualTo("CONSULTATION");
		assertThat(created.get("status").asString()).isEqualTo("REQUESTED");
		assertThat(created.get("serviceName").asString()).isEqualTo("Consultation");
		assertThat(Instant.parse(created.get("requestedStart").asString())).isEqualTo(Instant.parse((String) body.get("requestedStart")));
		assertThat(created.get("message").asString()).isEqualTo("Your request is pending. We will confirm it with you.");
		assertThat(Instant.parse(created.get("createdAt").asString())).isBetween(Instant.now().minusSeconds(60), Instant.now().plusSeconds(60));
		assertThat(keys(created)).containsExactlyInAnyOrder("refNo", "type", "status", "serviceName", "requestedStart", "message", "createdAt");

		Map<String, Object> row = appointmentRow(created.get("refNo").asString());
		assertThat(row.get("status")).isEqualTo("REQUESTED");
		assertThat(row.get("type")).isEqualTo("CONSULTATION");
		assertThat(row.get("confirmed_start")).isNull();
		assertThat(row.get("confirmed_end")).isNull();
		assertThat(row.get("resource_id")).isNull();
		assertThat(row.get("service_id")).isEqualTo(consultationServiceId());
		assertThat(row.get("notes")).isEqualTo("Pigmentation on my cheeks");
	}

	@Test
	void nothingTheCustomerSendsCanMakeTheAppointmentAnythingButARequest() throws Exception {
		String email = uniqueEmail();
		Map<String, Object> body = consultationBody(email);
		body.put("status", "CONFIRMED");
		body.put("type", "TREATMENT");
		body.put("confirmedStart", inDays(8).toString());
		body.put("confirmedEnd", inDays(8).plus(1, ChronoUnit.HOURS).toString());
		body.put("resourceId", staffId());
		body.put("decisionReason", "Confirmed by me");
		body.put("refNo", "BKG-000001");

		Reply reply = request(body);

		assertThat(reply.status()).isEqualTo(201);
		String refNo = body(reply).get("refNo").asString();
		assertThat(refNo).isNotEqualTo("BKG-000001");
		Map<String, Object> row = appointmentRow(refNo);
		assertThat(row.get("status")).isEqualTo("REQUESTED");
		assertThat(row.get("type")).isEqualTo("CONSULTATION");
		assertThat(row.get("confirmed_start")).isNull();
		assertThat(row.get("confirmed_end")).isNull();
		assertThat(row.get("resource_id")).isNull();
		assertThat(row.get("decision_reason")).isNull();
	}

	@Test
	void theRequestedTimeIsOnlyAPreferenceSoItNeverClashesWithTheDiary() throws Exception {
		Instant taken = inDays(7);
		insertAppointment(insertCustomer("94772223333", uniqueEmail()), refNo(), "CONSULTATION", consultationServiceId(), "CONFIRMED",
				taken, taken, taken.plus(1, ChronoUnit.HOURS), staffId());
		Map<String, Object> body = consultationBody(uniqueEmail());
		body.put("requestedStart", taken.toString());

		assertThat(request(body).status()).isEqualTo(201);
	}

	@Test
	void aTimeWithAnOffsetIsTheSameMomentAndIsAnsweredInUtc() throws Exception {
		Instant start = inDays(7);
		Map<String, Object> body = consultationBody(uniqueEmail());
		body.put("requestedStart", DateTimeFormatter.ISO_OFFSET_DATE_TIME.format(start.atOffset(ZoneOffset.ofHoursMinutes(5, 30))));

		Reply reply = request(body);

		assertThat(reply.status()).isEqualTo(201);
		assertThat(body(reply).get("requestedStart").asString()).isEqualTo(start.toString());
		assertThat(body(reply).get("requestedStart").asString()).endsWith("Z");
	}

	// --- who is asking -----------------------------------------------------------------------------------------------

	@Test
	void aReturningGuestWithTheSamePhoneAndEmailIsTheSameCustomerHoweverThePhoneIsTyped() throws Exception {
		String email = uniqueEmail();
		Map<String, Object> first = consultationBody(email);
		first.put("customer", customer("Nimali Perera", "077 123 4567", email));
		Map<String, Object> second = consultationBody(email.toUpperCase());
		second.put("customer", customer("Nimali P.", "+94 77 123 4567", email.toUpperCase()));

		assertThat(request(first).status()).isEqualTo(201);
		assertThat(request(second).status()).isEqualTo(201);

		assertThat(countCustomers(email)).isEqualTo(1);
		assertThat(countAppointmentsOf(email)).isEqualTo(2);
	}

	@Test
	void theSamePhoneWithAnotherEmailIsAnotherGuest() throws Exception {
		String first = uniqueEmail();
		String second = uniqueEmail();

		request(consultationBody(first));
		request(consultationBody(second));

		assertThat(countCustomers(first)).isEqualTo(1);
		assertThat(countCustomers(second)).isEqualTo(1);
	}

	@Test
	void aLoggedInCustomerRequestsAsThemselvesAndTheCustomerBlockIsIgnored() throws Exception {
		String email = uniqueEmail();
		Session mine = loggedInCustomer("94771111111", email);
		String typedEmail = uniqueEmail();
		Map<String, Object> body = consultationBody(typedEmail);

		Reply reply = requestAs(mine, body);

		assertThat(reply.status()).isEqualTo(201);
		Map<String, Object> row = appointmentRow(body(reply).get("refNo").asString());
		long accountCustomer = jdbc.queryForObject("SELECT id FROM customers WHERE email = ?", Long.class, email);
		assertThat(row.get("customer_id")).isEqualTo(accountCustomer);
		assertThat(countCustomers(typedEmail)).isZero();
	}

	@Test
	void aLoggedInCustomerNeedsNoCustomerBlock() throws Exception {
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		Map<String, Object> body = consultationBody(uniqueEmail());
		body.remove("customer");

		assertThat(requestAs(mine, body).status()).isEqualTo(201);
	}

	@Test
	void aGuestNeverJoinsAnAccountsRecordByTypingItsDetails() throws Exception {
		String email = uniqueEmail();
		loggedInCustomer("94771234567", email);
		Map<String, Object> body = consultationBody(email);
		body.put("customer", customer("Someone Else", "0771234567", email));

		Reply reply = request(body);

		assertThat(reply.status()).isEqualTo(201);
		Map<String, Object> row = appointmentRow(body(reply).get("refNo").asString());
		Long ownerOfRecord = jdbc.queryForObject("SELECT user_id FROM customers WHERE id = ?", Long.class, row.get("customer_id"));
		assertThat(ownerOfRecord).isNull();
		assertThat(countCustomers(email)).isEqualTo(2);
	}

	@Test
	void anOwnerIsTreatedAsAGuestAndHasToGiveTheirDetails() throws Exception {
		Session owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);
		Map<String, Object> without = consultationBody(uniqueEmail());
		without.remove("customer");

		Reply refused = requestAs(owner, without);
		Reply accepted = requestAs(owner, consultationBody(uniqueEmail()));

		assertThat(refused.status()).isEqualTo(400);
		assertThat(fieldNames(body(refused))).contains("customer");
		assertThat(accepted.status()).isEqualTo(201);
	}

	@Test
	void aGuestMustGiveTheirDetails() throws Exception {
		Map<String, Object> noCustomer = consultationBody(uniqueEmail());
		noCustomer.remove("customer");
		Map<String, Object> badPhone = consultationBody(uniqueEmail());
		badPhone.put("customer", customer("Nimali Perera", "12345", uniqueEmail()));
		Map<String, Object> noName = consultationBody(uniqueEmail());
		noName.put("customer", customer("   ", "0771234567", uniqueEmail()));
		Map<String, Object> badEmail = consultationBody(uniqueEmail());
		badEmail.put("customer", customer("Nimali Perera", "0771234567", "not-an-email"));

		Reply none = request(noCustomer);
		Reply phone = request(badPhone);
		Reply name = request(noName);
		Reply email = request(badEmail);

		assertThat(none.status()).isEqualTo(400);
		assertThat(fieldNames(body(none))).contains("customer");
		assertThat(fieldNames(body(phone))).contains("customer.phone");
		assertThat(fieldNames(body(name))).contains("customer.fullName");
		assertThat(fieldNames(body(email))).contains("customer.email");
		assertThat(body(none).get("code").asString()).isEqualTo("VALIDATION_FAILED");
	}

	// --- the time ----------------------------------------------------------------------------------------------------

	@Test
	void theRequestedTimeIsRequiredAndMustBeATime() throws Exception {
		Map<String, Object> missing = consultationBody(uniqueEmail());
		missing.remove("requestedStart");
		Map<String, Object> notATime = consultationBody(uniqueEmail());
		notATime.put("requestedStart", "tomorrow morning");

		Reply none = request(missing);
		Reply bad = request(notATime);

		assertThat(none.status()).isEqualTo(400);
		assertThat(fieldNames(body(none))).contains("requestedStart");
		assertThat(bad.status()).isEqualTo(400);
		assertThat(body(bad).get("code").asString()).isEqualTo("VALIDATION_FAILED");
	}

	@Test
	void theRequestedTimeMustBeInTheFuture() throws Exception {
		Map<String, Object> past = consultationBody(uniqueEmail());
		past.put("requestedStart", Instant.now().minus(1, ChronoUnit.HOURS).toString());

		Reply reply = request(past);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("requestedStart");
		assertThat(countAppointmentsOf(((Map<?, ?>) past.get("customer")).get("email").toString())).isZero();
	}

	@Test
	void theRequestedTimeMustBeWithinTheNextYear() throws Exception {
		Map<String, Object> far = consultationBody(uniqueEmail());
		far.put("requestedStart", Instant.now().plus(367, ChronoUnit.DAYS).toString());
		Map<String, Object> nearEnough = consultationBody(uniqueEmail());
		nearEnough.put("requestedStart", Instant.now().plus(360, ChronoUnit.DAYS).toString());

		Reply tooFar = request(far);

		assertThat(tooFar.status()).isEqualTo(400);
		assertThat(fieldNames(body(tooFar))).contains("requestedStart");
		assertThat(request(nearEnough).status()).isEqualTo(201);
	}

	// --- the service: only ever a consultation ---------------------------------------------------------------------

	@Test
	void aConsultationMayNameTheConsultationService() throws Exception {
		Map<String, Object> body = consultationBody(uniqueEmail());
		body.put("serviceId", consultationServiceId());

		Reply reply = request(body);

		assertThat(reply.status()).isEqualTo(201);
		assertThat(appointmentRow(body(reply).get("refNo").asString()).get("service_id")).isEqualTo(consultationServiceId());
	}

	@Test
	void aTreatmentCannotBeRequestedThroughTheConsultationEndpointBecauseThatWouldSkipTheGate() throws Exception {
		String email = uniqueEmail();
		Map<String, Object> body = consultationBody(email);
		body.put("serviceId", treatmentServiceId());

		Reply reply = request(body);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("serviceId");
		assertThat(countAppointmentsOf(email)).isZero();
		assertThat(countCustomers(email)).isZero();
	}

	@Test
	void aServiceThatDoesNotExistOrIsSwitchedOffIsRefused() throws Exception {
		long off = insertService("Zz Test Old Consultation", "CONSULTATION", false);
		Map<String, Object> unknown = consultationBody(uniqueEmail());
		unknown.put("serviceId", 999_999_999L);
		Map<String, Object> switchedOff = consultationBody(uniqueEmail());
		switchedOff.put("serviceId", off);

		assertThat(request(unknown).status()).isEqualTo(400);
		Reply reply = request(switchedOff);
		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("serviceId");
	}

	@Test
	void withNoActiveConsultationServiceTheRequestIsStillSavedWithNoService() throws Exception {
		jdbc.update("UPDATE services SET active = false WHERE kind = 'CONSULTATION'");
		try {
			Reply reply = request(consultationBody(uniqueEmail()));

			assertThat(reply.status()).isEqualTo(201);
			assertThat(body(reply).has("serviceName")).isFalse();
			assertThat(appointmentRow(body(reply).get("refNo").asString()).get("service_id")).isNull();
		} finally {
			jdbc.update("UPDATE services SET active = true WHERE kind = 'CONSULTATION' AND name = 'Consultation'");
		}
	}

	// --- notes -------------------------------------------------------------------------------------------------------

	@Test
	void notesAreTrimmedAndBlankNotesCountAsNone() throws Exception {
		Map<String, Object> padded = consultationBody(uniqueEmail());
		padded.put("notes", "  Dry skin  ");
		Map<String, Object> blank = consultationBody(uniqueEmail());
		blank.put("notes", "   ");
		Map<String, Object> absent = consultationBody(uniqueEmail());
		absent.remove("notes");

		assertThat(appointmentRow(refNoOf(request(padded))).get("notes")).isEqualTo("Dry skin");
		assertThat(appointmentRow(refNoOf(request(blank))).get("notes")).isNull();
		assertThat(appointmentRow(refNoOf(request(absent))).get("notes")).isNull();
	}

	@Test
	void notesMayBeUpToAThousandCharactersAndNoMore() throws Exception {
		Map<String, Object> exactly = consultationBody(uniqueEmail());
		exactly.put("notes", "a".repeat(1000));
		Map<String, Object> over = consultationBody(uniqueEmail());
		over.put("notes", "a".repeat(1001));

		assertThat(request(exactly).status()).isEqualTo(201);
		Reply reply = request(over);
		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldNames(body(reply))).contains("notes");
	}

	// --- reference numbers -------------------------------------------------------------------------------------------

	@Test
	void referenceNumbersCountUpOneByOneAndAreNeverReused() throws Exception {
		String first = refNoOf(request(consultationBody(uniqueEmail())));
		String second = refNoOf(request(consultationBody(uniqueEmail())));

		assertThat(Long.parseLong(second.substring(4))).isEqualTo(Long.parseLong(first.substring(4)) + 1);

		// A refused request still uses up a number's turn only if it got as far as saving: this one does not.
		Map<String, Object> bad = consultationBody(uniqueEmail());
		bad.remove("requestedStart");
		request(bad);
		String third = refNoOf(request(consultationBody(uniqueEmail())));
		assertThat(Long.parseLong(third.substring(4))).isGreaterThan(Long.parseLong(second.substring(4)));
	}

	// --- the rest of the door ----------------------------------------------------------------------------------------

	@Test
	void aRequestWithoutTheCsrfTokenIsRefused() throws Exception {
		Reply reply = http.post(CONSULTATION, json.writeValueAsString(consultationBody(uniqueEmail())));

		assertThat(reply.status()).isEqualTo(403);
	}

}
