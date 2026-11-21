package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// GET /api/v1/appointments/{refNo}?phone= : the guest lookup of a request's status. It needs the reference AND the phone,
// and every miss is the same 404, so nobody can find out which part was wrong. It shows what the customer needs (the status
// and the time) and never what is the owner's (the reason, the resource, the customer's details).
class AppointmentLookupTests extends BookingTestBase {

	private static final String NO_MATCH = "No booking matches that reference and phone number.";

	private static List<String> keys(JsonNode node) {
		List<String> keys = new ArrayList<>();
		node.propertyNames().forEach(keys::add);
		return keys;
	}

	// --- finding it --------------------------------------------------------------------------------------------------

	@Test
	void aGuestFindsTheirRequestWithTheReferenceAndThePhoneAndSeesWhatTheyWereToldWhenAskingForIt() throws Exception {
		Reply created = request(consultationBody(uniqueEmail()));
		String refNo = refNoOf(created);

		Reply reply = lookup(refNo, "0771234567");

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply)).isEqualTo(body(created));
	}

	@Test
	void thePhoneMayBeTypedAnyWayAndTheReferenceInAnyCase() throws Exception {
		String refNo = refNoOf(request(consultationBody(uniqueEmail())));

		for (String phone : List.of("0771234567", "077 123 4567", "+94 77 123 4567", "94771234567", "771234567")) {
			assertThat(lookup(refNo.toLowerCase(), phone).status()).as(phone).isEqualTo(200);
		}
		// Spaces typed around it reach the server as %20, the way the website sends them.
		assertThat(lookup("%20%20" + refNo + "%20%20", "0771234567").status()).isEqualTo(200);
	}

	@Test
	void anAccountsAppointmentCanBeLookedUpWithItsPhoneToo() throws Exception {
		long customer = insertCustomer("94779998888", uniqueEmail());
		String refNo = refNo();
		insertRequest(customer, refNo);

		assertThat(lookup(refNo, "0779998888").status()).isEqualTo(200);
	}

	// --- every miss is the same ------------------------------------------------------------------------------------

	@Test
	void everyMissGivesTheSameAnswerSoNobodyLearnsWhichPartWasWrong() throws Exception {
		String refNo = refNoOf(request(consultationBody(uniqueEmail())));

		List<Reply> misses = new ArrayList<>();
		misses.add(lookup(refNo, "0779999999"));
		misses.add(lookup(refNo, null));
		misses.add(lookup(refNo, ""));
		misses.add(lookup(refNo, "not a phone"));
		misses.add(lookup("BKG-999999", "0771234567"));
		misses.add(lookup("not-a-reference", "0771234567"));
		misses.add(lookup("ORD-000001", "0771234567"));

		for (Reply miss : misses) {
			assertThat(miss.status()).isEqualTo(404);
			assertThat(miss.body()).isEqualTo(misses.get(0).body());
		}
		assertThat(body(misses.get(0)).get("code").asString()).isEqualTo("NOT_FOUND");
		assertThat(body(misses.get(0)).get("message").asString()).isEqualTo(NO_MATCH);
	}

	// --- what is shown, and what is not ------------------------------------------------------------------------------

	@Test
	void aRequestShowsNoConfirmedTimeBecauseNothingIsBookedYet() throws Exception {
		String refNo = refNoOf(request(consultationBody(uniqueEmail())));

		JsonNode found = body(lookup(refNo, "0771234567"));

		assertThat(found.get("status").asString()).isEqualTo("REQUESTED");
		assertThat(found.has("confirmedStart")).isFalse();
		assertThat(found.has("confirmedEnd")).isFalse();
		assertThat(keys(found)).containsExactlyInAnyOrder("refNo", "type", "status", "serviceName", "requestedStart", "message", "createdAt");
	}

	@Test
	void aConfirmedAppointmentShowsItsTimeInUtc() throws Exception {
		long customer = insertCustomer("94771234567", uniqueEmail());
		String refNo = refNo();
		Instant start = Instant.parse("2027-03-10T04:30:00Z");
		insertAppointment(customer, refNo, "TREATMENT", treatmentServiceId(), "CONFIRMED", start.minus(1, ChronoUnit.DAYS), start,
				start.plus(1, ChronoUnit.HOURS), staffId());

		JsonNode found = body(lookup(refNo, "0771234567"));

		assertThat(found.get("status").asString()).isEqualTo("CONFIRMED");
		assertThat(found.get("type").asString()).isEqualTo("TREATMENT");
		assertThat(found.get("confirmedStart").asString()).isEqualTo("2027-03-10T04:30:00Z");
		assertThat(found.get("confirmedEnd").asString()).isEqualTo("2027-03-10T05:30:00Z");
		assertThat(found.get("message").asString()).isEqualTo("Your appointment is confirmed.");
		assertThat(keys(found)).containsExactlyInAnyOrder("refNo", "type", "status", "serviceName", "requestedStart", "confirmedStart",
				"confirmedEnd", "message", "createdAt");
	}

	@Test
	void eachStatusSaysSomethingPlain() throws Exception {
		long customer = insertCustomer("94771234567", uniqueEmail());
		Instant start = Instant.parse("2027-03-10T04:30:00Z");
		String completed = refNo();
		String rejected = refNo();
		String cancelled = refNo();
		insertAppointment(customer, completed, "CONSULTATION", null, "COMPLETED", start, start, start.plus(30, ChronoUnit.MINUTES), staffId());
		insertAppointment(customer, rejected, "CONSULTATION", null, "REJECTED", start, null, null, null);
		insertAppointment(customer, cancelled, "CONSULTATION", null, "CANCELLED", start, null, null, null);

		assertThat(body(lookup(completed, "0771234567")).get("message").asString()).isEqualTo("This appointment is complete.");
		assertThat(body(lookup(rejected, "0771234567")).get("message").asString())
				.isEqualTo("We could not confirm this time. Please contact us to arrange another.");
		assertThat(body(lookup(cancelled, "0771234567")).get("message").asString()).isEqualTo("This appointment was cancelled.");
	}

	@Test
	void theOwnersReasonTheResourceAndTheCustomersDetailsAreNeverShown() throws Exception {
		long customer = insertCustomer("94771234567", uniqueEmail());
		String refNo = refNo();
		insertAppointment(customer, refNo, "CONSULTATION", null, "REJECTED", Instant.parse("2027-03-10T04:30:00Z"), null, null, null);
		jdbc.update("UPDATE appointments SET decision_reason = 'Owner is away', notes = 'My private concern' WHERE ref_no = ?", refNo);

		Reply reply = lookup(refNo, "0771234567");

		assertThat(reply.body()).doesNotContain("Owner is away").doesNotContain("My private concern").doesNotContain("Booking Test")
				.doesNotContain("resource").doesNotContain("decision");
	}

	@Test
	void aRequestWithNoServiceHasNoServiceName() throws Exception {
		long customer = insertCustomer("94771234567", uniqueEmail());
		String refNo = refNo();
		insertAppointment(customer, refNo, "CONSULTATION", null, "REQUESTED", Instant.parse("2027-03-10T04:30:00Z"), null, null, null);

		assertThat(body(lookup(refNo, "0771234567")).has("serviceName")).isFalse();
	}

}
