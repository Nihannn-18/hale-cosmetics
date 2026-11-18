package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// GET /api/v1/admin/calendar?from=&to=: the confirmed appointments that overlap a range, for the owner's day, week and month
// views. from is included and to is not, so a week's range can be handed on to the next week without anything showing twice.
class AdminCalendarTests extends AdminBookingTestBase {

	// A quiet stretch of the diary nothing else uses, so these tests see only what they put there.
	private static final Instant DAY = Instant.parse("2031-05-12T04:30:00Z");

	private static String range(Instant from, Instant to) {
		return CALENDAR + "?from=" + from + "&to=" + to;
	}

	private static List<String> refs(JsonNode entries) {
		List<String> refs = new ArrayList<>();
		entries.forEach(entry -> refs.add(entry.get("refNo").asString()));
		return refs;
	}

	private String inDiary(Instant start, int minutes) {
		long id = confirmedAt(start, plus(start, minutes));
		return refOf(id);
	}

	@Test
	void anEntryHasWhatACalendarNeeds() throws Exception {
		long id = confirmedAt(DAY, plus(DAY, 45));

		Reply reply = ownerGet(range(DAY.minus(1, ChronoUnit.DAYS), DAY.plus(1, ChronoUnit.DAYS)));

		assertThat(reply.status()).isEqualTo(200);
		JsonNode entry = body(reply).get(0);
		assertThat(entry.get("id").asLong()).isEqualTo(id);
		assertThat(entry.get("refNo").asString()).isEqualTo(refOf(id));
		assertThat(entry.get("type").asString()).isEqualTo("CONSULTATION");
		assertThat(entry.get("status").asString()).isEqualTo("CONFIRMED");
		assertThat(entry.get("title").asString()).isEqualTo("Consultation · Booking Test");
		assertThat(entry.get("start").asString()).isEqualTo(DAY.toString());
		assertThat(entry.get("end").asString()).isEqualTo(plus(DAY, 45).toString());
		assertThat(entry.get("resourceId").asLong()).isEqualTo(staffId());
		List<String> keys = new ArrayList<>();
		entry.propertyNames().forEach(keys::add);
		assertThat(keys).containsExactlyInAnyOrder("id", "refNo", "type", "title", "start", "end", "resourceId", "status");
	}

	@Test
	void onlyConfirmedAppointmentsAreOnTheCalendar() throws Exception {
		long customer = insertCustomer("94771234567", uniqueEmail());
		insertAppointment(customer, refNo(), "CONSULTATION", null, "REQUESTED", DAY, null, null, null);
		insertAppointment(customer, refNo(), "CONSULTATION", null, "REJECTED", DAY, null, null, null);
		insertAppointment(customer, refNo(), "CONSULTATION", null, "CANCELLED", DAY, null, null, null);
		insertAppointment(customer, refNo(), "CONSULTATION", null, "COMPLETED", DAY, DAY, plus(DAY, 30), staffId());
		String confirmed = inDiary(plus(DAY, 120), 30);

		List<String> shown = refs(body(ownerGet(range(DAY.minus(1, ChronoUnit.DAYS), DAY.plus(1, ChronoUnit.DAYS)))));

		assertThat(shown).containsExactly(confirmed);
	}

	@Test
	void theRangeIncludesItsStartAndExcludesItsEndAndAnythingThatOverlapsIsIn() throws Exception {
		String morning = inDiary(DAY, 60);
		String noon = inDiary(plus(DAY, 120), 60);
		String evening = inDiary(plus(DAY, 600), 60);

		Instant from = plus(DAY, 60);
		Instant to = plus(DAY, 120);
		// [DAY, DAY+60) ends exactly when the range starts, and [DAY+120, ...) starts exactly when it ends: neither is in.
		assertThat(refs(body(ownerGet(range(from, to))))).isEmpty();
		// Starting the range one minute earlier catches the end of the morning one.
		assertThat(refs(body(ownerGet(range(plus(from, -1), to))))).containsExactly(morning);
		// Ending the range one minute later catches the start of the noon one.
		assertThat(refs(body(ownerGet(range(from, plus(to, 1)))))).containsExactly(noon);
		// A range that sits inside one appointment still shows it.
		assertThat(refs(body(ownerGet(range(plus(DAY, 10), plus(DAY, 20)))))).containsExactly(morning);
		assertThat(refs(body(ownerGet(range(DAY, plus(DAY, 1000)))))).containsExactly(morning, noon, evening);
	}

	@Test
	void entriesComeInTheOrderTheyHappen() throws Exception {
		String late = inDiary(plus(DAY, 300), 30);
		String early = inDiary(plus(DAY, 60), 30);
		String middle = inDiary(plus(DAY, 180), 30);

		assertThat(refs(body(ownerGet(range(DAY, plus(DAY, 1000)))))).containsExactly(early, middle, late);
	}

	@Test
	void everyResourceIsOnTheCalendar() throws Exception {
		long room = jdbc.queryForObject("SELECT id FROM resources WHERE type = 'ROOM' AND name NOT LIKE 'Zz Test%' ORDER BY id LIMIT 1", Long.class);
		long onStaff = confirmedAt(DAY, plus(DAY, 30));
		long inRoom = confirmedAt(DAY, plus(DAY, 30), room);

		JsonNode entries = body(ownerGet(range(DAY.minus(1, ChronoUnit.HOURS), plus(DAY, 600))));

		assertThat(refs(entries)).containsExactlyInAnyOrder(refOf(onStaff), refOf(inRoom));
	}

	@Test
	void aTreatmentIsTitledWithItsService() throws Exception {
		Instant start = plus(DAY, 200);
		long customer = insertCustomer("94771234567", uniqueEmail());
		insertAppointment(customer, refNo(), "TREATMENT", treatmentServiceId(), "CONFIRMED", start, start, plus(start, 60), staffId());
		String service = jdbc.queryForObject("SELECT name FROM services WHERE id = ?", String.class, treatmentServiceId());

		JsonNode entry = body(ownerGet(range(DAY, plus(DAY, 1000)))).get(0);

		assertThat(entry.get("title").asString()).isEqualTo(service + " · Booking Test");
	}

	@Test
	void anAppointmentWithNoServiceIsTitledAsAConsultation() throws Exception {
		Instant start = plus(DAY, 200);
		insertAppointment(insertCustomer("94771234567", uniqueEmail()), refNo(), "CONSULTATION", null, "CONFIRMED", start, start,
				plus(start, 30), staffId());

		JsonNode entry = body(ownerGet(range(DAY, plus(DAY, 1000)))).get(0);

		assertThat(entry.get("title").asString()).isEqualTo("Consultation · Booking Test");
	}

	@Test
	void aBadRangeIsRefused() throws Exception {
		Instant to = DAY.plus(7, ChronoUnit.DAYS);

		List<String> bad = List.of(CALENDAR, CALENDAR + "?from=" + DAY, CALENDAR + "?to=" + to, range(DAY, DAY), range(to, DAY),
				CALENDAR + "?from=yesterday&to=" + to, range(DAY, DAY.plus(63, ChronoUnit.DAYS)));
		for (String path : bad) {
			Reply reply = ownerGet(path);
			assertThat(reply.status()).as(path).isEqualTo(400);
			assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
		}
		assertThat(ownerGet(range(DAY, DAY.plus(62, ChronoUnit.DAYS))).status()).isEqualTo(200);
	}

	@Test
	void anEmptyRangeGivesAnEmptyList() throws Exception {
		Reply reply = ownerGet(range(Instant.parse("2035-01-01T00:00:00Z"), Instant.parse("2035-01-08T00:00:00Z")));

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply)).isEmpty();
	}

}
