package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import jakarta.persistence.EntityManagerFactory;
import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// GET /api/v1/admin/appointments and /admin/appointments/{id}: the owner's inbox and one appointment in full. The inbox
// can be filtered by status, type and the day the customer asked for, newest first, in pages.
class AdminAppointmentReadTests extends AdminBookingTestBase {

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private static List<String> refs(JsonNode page) {
		List<String> refs = new ArrayList<>();
		page.get("items").forEach(item -> refs.add(item.get("refNo").asString()));
		return refs;
	}

	private static List<String> strings(JsonNode array) {
		List<String> values = new ArrayList<>();
		array.forEach(value -> values.add(value.asString()));
		return values;
	}

	// An appointment of this status and type, for a named customer, made at this time (so the order is certain).
	private String make(String customerName, String status, String type, Instant requestedStart, int minutesAgo) {
		long customer = jdbc.queryForObject("INSERT INTO customers (full_name, phone, email) VALUES (?, '94771234567', ?) RETURNING id", Long.class,
				customerName, uniqueEmail());
		String ref = refNo();
		Long service = type.equals("TREATMENT") ? treatmentServiceId() : consultationServiceId();
		Instant confirmedStart = status.equals("CONFIRMED") ? requestedStart : null;
		Instant confirmedEnd = confirmedStart == null ? null : plus(confirmedStart, 30);
		Long resource = confirmedStart == null ? null : staffId();
		long id = insertAppointment(customer, ref, type, service, status, requestedStart, confirmedStart, confirmedEnd, resource);
		jdbc.update("UPDATE appointments SET created_at = now() - (? * interval '1 minute') WHERE id = ?", minutesAgo, id);
		return ref;
	}

	// --- the inbox ---------------------------------------------------------------------------------------------------

	@Test
	void theInboxIsNewestFirstAndEachRowHasWhatTheOwnerNeedsToChoose() throws Exception {
		String old = make("Old Customer", "REQUESTED", "CONSULTATION", freshDay(), 30);
		String recent = make("Recent Customer", "CONFIRMED", "TREATMENT", freshDay(), 10);

		Reply reply = ownerGet(ADMIN + "?size=100");

		assertThat(reply.status()).isEqualTo(200);
		JsonNode page = body(reply);
		List<String> all = refs(page);
		assertThat(all.indexOf(recent)).isLessThan(all.indexOf(old));
		JsonNode row = null;
		for (JsonNode item : page.get("items")) {
			if (item.get("refNo").asString().equals(recent)) {
				row = item;
			}
		}
		assertThat(row).isNotNull();
		assertThat(row.get("id").asLong()).isPositive();
		assertThat(row.get("type").asString()).isEqualTo("TREATMENT");
		assertThat(row.get("status").asString()).isEqualTo("CONFIRMED");
		assertThat(row.get("customerName").asString()).isEqualTo("Recent Customer");
		assertThat(row.get("customerPhone").asString()).isEqualTo("94771234567");
		assertThat(row.get("serviceName").asString()).isNotBlank();
		assertThat(row.has("confirmedStart")).isTrue();
		assertThat(row.has("requestedStart")).isTrue();
		assertThat(row.has("createdAt")).isTrue();
		List<String> keys = new ArrayList<>();
		row.propertyNames().forEach(keys::add);
		assertThat(keys).containsExactlyInAnyOrder("id", "refNo", "type", "status", "serviceName", "customerName", "customerPhone",
				"requestedStart", "confirmedStart", "createdAt");
	}

	@Test
	void theInboxCanBeFilteredByStatusAndByType() throws Exception {
		String requestedConsult = make("A", "REQUESTED", "CONSULTATION", freshDay(), 5);
		String requestedTreatment = make("B", "REQUESTED", "TREATMENT", freshDay(), 4);
		String rejected = make("C", "REJECTED", "CONSULTATION", freshDay(), 3);

		List<String> requested = refs(body(ownerGet(ADMIN + "?status=REQUESTED&size=100")));
		List<String> treatments = refs(body(ownerGet(ADMIN + "?type=TREATMENT&size=100")));
		List<String> both = refs(body(ownerGet(ADMIN + "?status=REQUESTED&type=CONSULTATION&size=100")));

		assertThat(requested).contains(requestedConsult, requestedTreatment).doesNotContain(rejected);
		assertThat(treatments).contains(requestedTreatment).doesNotContain(requestedConsult, rejected);
		assertThat(both).contains(requestedConsult).doesNotContain(requestedTreatment, rejected);
	}

	@Test
	void theInboxCanBeFilteredByTheColomboDayTheCustomerAskedFor() throws Exception {
		// 18:30 UTC is midnight in Colombo: the last minute of one Colombo day and the first of the next.
		Instant lastMinute = Instant.parse("2027-06-10T18:29:00Z");
		Instant firstMinute = Instant.parse("2027-06-10T18:30:00Z");
		String onTenth = make("D1", "REQUESTED", "CONSULTATION", lastMinute, 5);
		String onEleventh = make("D2", "REQUESTED", "CONSULTATION", firstMinute, 4);

		List<String> tenth = refs(body(ownerGet(ADMIN + "?from=2027-06-10&to=2027-06-10&size=100")));
		List<String> eleventh = refs(body(ownerGet(ADMIN + "?from=2027-06-11&to=2027-06-11&size=100")));
		List<String> both = refs(body(ownerGet(ADMIN + "?from=2027-06-10&to=2027-06-11&size=100")));
		List<String> fromOnly = refs(body(ownerGet(ADMIN + "?from=2027-06-11&size=100")));
		List<String> toOnly = refs(body(ownerGet(ADMIN + "?to=2027-06-10&size=100")));

		assertThat(tenth).contains(onTenth).doesNotContain(onEleventh);
		assertThat(eleventh).contains(onEleventh).doesNotContain(onTenth);
		assertThat(both).contains(onTenth, onEleventh);
		assertThat(fromOnly).contains(onEleventh).doesNotContain(onTenth);
		assertThat(toOnly).contains(onTenth).doesNotContain(onEleventh);
	}

	@Test
	void aBadFilterIsRefused() throws Exception {
		for (String query : List.of("?status=MAYBE", "?type=FACIAL", "?from=yesterday", "?to=2027-13-45", "?from=2027-06-11&to=2027-06-10", "?size=0",
				"?size=101", "?page=-1")) {
			Reply reply = ownerGet(ADMIN + query);
			assertThat(reply.status()).as(query).isEqualTo(400);
			assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
		}
	}

	@Test
	void theInboxIsPaged() throws Exception {
		make("P1", "REQUESTED", "CONSULTATION", freshDay(), 3);
		make("P2", "REQUESTED", "CONSULTATION", freshDay(), 2);
		make("P3", "REQUESTED", "CONSULTATION", freshDay(), 1);

		JsonNode first = body(ownerGet(ADMIN + "?status=REQUESTED&size=2"));
		JsonNode second = body(ownerGet(ADMIN + "?status=REQUESTED&size=2&page=1"));

		assertThat(first.get("items")).hasSize(2);
		assertThat(first.get("totalItems").asInt()).isGreaterThanOrEqualTo(3);
		assertThat(first.get("totalPages").asInt()).isGreaterThanOrEqualTo(2);
		assertThat(second.get("page").asInt()).isEqualTo(1);
		assertThat(refs(second)).doesNotContainAnyElementsOf(refs(first));
	}

	@Test
	void theInboxRunsTheSameNumberOfQueriesHoweverLongItIs() throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		String onlyHere = "?type=TREATMENT&status=REQUESTED&size=100";
		long baseline = jdbc.queryForObject("SELECT count(*) FROM appointments WHERE type = 'TREATMENT' AND status = 'REQUESTED'", Long.class);
		make("Q0", "REQUESTED", "TREATMENT", freshDay(), 50);

		statistics.clear();
		Reply few = ownerGet(ADMIN + onlyHere);
		long queriesForFew = statistics.getPrepareStatementCount();
		for (int i = 0; i < 5; i++) {
			make("Q" + (i + 1), "REQUESTED", "TREATMENT", freshDay(), 40 - i);
		}
		statistics.clear();
		Reply many = ownerGet(ADMIN + onlyHere);
		long queriesForMany = statistics.getPrepareStatementCount();

		assertThat(few.status()).isEqualTo(200);
		assertThat(body(many).get("items")).hasSize((int) baseline + 6);
		assertThat(queriesForFew).isPositive();
		assertThat(queriesForMany).isEqualTo(queriesForFew).isLessThanOrEqualTo(3);
	}

	// --- one appointment in full ----------------------------------------------------------------------------------

	@Test
	void aRequestShowsTheCustomerTheServiceTheNotesAndWhatMayBeDoneNext() throws Exception {
		String email = uniqueEmail();
		String ref = refNoOf(request(consultationBody(email)));
		long id = jdbc.queryForObject("SELECT id FROM appointments WHERE ref_no = ?", Long.class, ref);

		Reply reply = ownerGet(ADMIN + "/" + id);

		assertThat(reply.status()).isEqualTo(200);
		JsonNode detail = body(reply);
		assertThat(detail.get("id").asLong()).isEqualTo(id);
		assertThat(detail.get("refNo").asString()).isEqualTo(ref);
		assertThat(detail.get("type").asString()).isEqualTo("CONSULTATION");
		assertThat(detail.get("status").asString()).isEqualTo("REQUESTED");
		assertThat(detail.get("service").get("name").asString()).isEqualTo("Consultation");
		assertThat(detail.get("service").get("durationMinutes").asInt()).isEqualTo(30);
		assertThat(detail.get("customer").get("fullName").asString()).isEqualTo("Nimali Perera");
		assertThat(detail.get("customer").get("phone").asString()).isEqualTo("94771234567");
		assertThat(detail.get("customer").get("email").asString()).isEqualTo(email);
		assertThat(detail.get("customer").get("id").asLong()).isPositive();
		assertThat(detail.get("notes").asString()).isEqualTo("Pigmentation on my cheeks");
		assertThat(detail.has("decisionReason")).isFalse();
		assertThat(detail.has("confirmedStart")).isFalse();
		assertThat(detail.has("resource")).isFalse();
		assertThat(strings(detail.get("actions"))).containsExactly("CONFIRM", "REJECT", "CANCEL");
		assertThat(Instant.parse(detail.get("requestedStart").asString())).isAfter(Instant.now());
		assertThat(detail.has("createdAt")).isTrue();
	}

	@Test
	void aConfirmedAppointmentShowsItsTimeItsResourceAndItsActions() throws Exception {
		Instant start = freshDay();
		long id = confirmedAt(start, plus(start, 30));

		JsonNode detail = body(ownerGet(ADMIN + "/" + id));

		assertThat(detail.get("confirmedStart").asString()).isEqualTo(start.toString());
		assertThat(detail.get("confirmedEnd").asString()).isEqualTo(plus(start, 30).toString());
		assertThat(detail.get("resource").get("name").asString()).isEqualTo("Owner / therapist");
		assertThat(detail.get("resource").get("type").asString()).isEqualTo("STAFF");
		assertThat(strings(detail.get("actions"))).containsExactly("RESCHEDULE", "COMPLETE", "CANCEL");
	}

	@Test
	void aFinishedAppointmentHasNoActionsAndShowsTheOwnersReason() throws Exception {
		long id = appointmentIn("REJECTED");
		jdbc.update("UPDATE appointments SET decision_reason = 'Away that week' WHERE id = ?", id);

		JsonNode detail = body(ownerGet(ADMIN + "/" + id));

		assertThat(detail.get("actions")).isEmpty();
		assertThat(detail.get("decisionReason").asString()).isEqualTo("Away that week");
	}

	@Test
	void aRequestWithNoServiceShowsNoService() throws Exception {
		long id = insertAppointment(insertCustomer("94771234567", uniqueEmail()), refNo(), "CONSULTATION", null, "REQUESTED", freshDay(), null, null, null);

		assertThat(body(ownerGet(ADMIN + "/" + id)).has("service")).isFalse();
	}

	@Test
	void anAppointmentThatDoesNotExistIs404AndAnIdThatIsNotANumberIs400() throws Exception {
		assertThat(ownerGet(ADMIN + "/999999999").status()).isEqualTo(404);
		assertThat(ownerGet(ADMIN + "/abc").status()).isEqualTo(400);
	}

	// --- who may look -----------------------------------------------------------------------------------------------

	@Test
	void withoutALoginTheAnswerIs401AndACustomerIs403() throws Exception {
		long id = requested();
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		for (String path : List.of(ADMIN, ADMIN + "/" + id, CALENDAR + "?from=2027-01-01T00:00:00Z&to=2027-01-08T00:00:00Z")) {
			assertThat(http.get(path).status()).as(path + " guest").isEqualTo(401);
			assertThat(http.get(path, customer.headers()).status()).as(path + " customer").isEqualTo(403);
		}
	}

}
