package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// Rule R3: no double booking. Confirming or rescheduling fails if it overlaps another confirmed appointment on the same
// resource (staff or room). The check runs inside the same transaction as the change, with the resource locked, so two
// owners clicking at once cannot both succeed; the database's exclusion constraint is the backstop behind it.
class AppointmentClashTests extends AdminBookingTestBase {

	private static final DateTimeFormatter COLOMBO_TIME = DateTimeFormatter.ofPattern("HH:mm").withZone(ZoneId.of("Asia/Colombo"));

	private long room() {
		return jdbc.queryForObject("SELECT id FROM resources WHERE type = 'ROOM' AND name NOT LIKE 'Zz Test%' ORDER BY id LIMIT 1", Long.class);
	}

	// --- confirming into a taken time -------------------------------------------------------------------------------

	@Test
	void confirmingIntoATimeThatOverlapsAConfirmedAppointmentOnTheSameResourceIsRefused() throws Exception {
		Instant start = freshDay();
		confirmedAt(start, plus(start, 60));
		long id = requestFor(start);

		for (Map<String, Object> overlapping : List.of(slot(start, plus(start, 60)), slot(plus(start, 30), plus(start, 90)),
				slot(plus(start, 15), plus(start, 45)), slot(plus(start, -30), plus(start, 120)), slot(plus(start, -30), plus(start, 1)))) {
			Reply reply = confirm(id, overlapping);

			assertThat(reply.status()).as(overlapping.toString()).isEqualTo(409);
			assertThat(body(reply).get("code").asString()).isEqualTo(CLASH);
		}
		assertThat(statusOf(id)).isEqualTo("REQUESTED");
		assertThat(row(id).get("resource_id")).isNull();
	}

	@Test
	void theRefusalNamesWhatIsAlreadyThereSoTheOwnerCanChooseAnotherTime() throws Exception {
		Instant start = freshDay();
		long taken = confirmedAt(start, plus(start, 60));
		long id = requestFor(start);

		JsonNode refusal = body(confirm(id, slot(plus(start, 30), plus(start, 90))));

		String message = refusal.get("message").asString();
		assertThat(message).contains("Owner / therapist").contains("is already booked from " + COLOMBO_TIME.format(start) + " to "
				+ COLOMBO_TIME.format(plus(start, 60))).contains(refOf(taken)).contains("Booking Test");
	}

	@Test
	void appointmentsThatOnlyTouchDoNotClash() throws Exception {
		Instant start = freshDay();
		confirmedAt(start, plus(start, 60));
		long after = requestFor(start);
		long before = requestFor(start);

		assertThat(confirm(after, slot(plus(start, 60), plus(start, 90))).status()).isEqualTo(200);
		assertThat(confirm(before, slot(plus(start, -30), start)).status()).isEqualTo(200);
	}

	@Test
	void theSameTimeOnAnotherResourceIsFree() throws Exception {
		Instant start = freshDay();
		confirmedAt(start, plus(start, 60));
		long id = requestFor(start);

		Reply reply = confirm(id, slot(start, plus(start, 60), room()));

		assertThat(reply.status()).isEqualTo(200);
	}

	@Test
	void onlyConfirmedAppointmentsHoldTheirTime() throws Exception {
		Instant start = freshDay();
		long customer = insertCustomer("94771234567", uniqueEmail());
		insertAppointment(customer, refNo(), "CONSULTATION", null, "REQUESTED", start, null, null, null);
		insertAppointment(customer, refNo(), "CONSULTATION", null, "REJECTED", start, null, null, null);
		insertAppointment(customer, refNo(), "CONSULTATION", null, "CANCELLED", start, null, null, null);
		insertAppointment(customer, refNo(), "CONSULTATION", null, "COMPLETED", start, start, plus(start, 60), staffId());
		long id = requestFor(start);

		assertThat(confirm(id, slot(start, plus(start, 60))).status()).isEqualTo(200);
	}

	@Test
	void aCancelledAppointmentGivesItsTimeBackToTheNextRequest() throws Exception {
		Instant start = freshDay();
		long first = confirmedAt(start, plus(start, 60));
		long second = requestFor(start);
		assertThat(confirm(second, slot(start, plus(start, 60))).status()).isEqualTo(409);

		assertThat(cancel(first, "Customer cancelled").status()).isEqualTo(200);

		assertThat(confirm(second, slot(start, plus(start, 60))).status()).isEqualTo(200);
	}

	@Test
	void aRefusedConfirmChangesNothing() throws Exception {
		Instant start = freshDay();
		confirmedAt(start, plus(start, 60));
		long id = requestFor(start);
		Map<String, Object> before = row(id);

		confirm(id, slot(start, plus(start, 60)));

		assertThat(row(id)).isEqualTo(before);
	}

	// --- rescheduling ------------------------------------------------------------------------------------------------

	@Test
	void reschedulingIntoATakenTimeIsRefusedAndTheAppointmentKeepsItsOwnTime() throws Exception {
		Instant start = freshDay();
		Instant other = freshDay();
		long mine = confirmedAt(start, plus(start, 30));
		confirmedAt(other, plus(other, 60));

		Reply reply = reschedule(mine, slot(plus(other, 30), plus(other, 90)));

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo(CLASH);
		assertThat(jdbc.queryForObject("SELECT confirmed_start FROM appointments WHERE id = ?", java.time.OffsetDateTime.class, mine).toInstant())
				.isEqualTo(start);
	}

	@Test
	void anAppointmentNeverClashesWithItselfSoItMayMoveByTenMinutes() throws Exception {
		Instant start = freshDay();
		long id = confirmedAt(start, plus(start, 60));

		Reply reply = reschedule(id, slot(plus(start, 10), plus(start, 70)));

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply).get("confirmedStart").asString()).isEqualTo(plus(start, 10).toString());
	}

	@Test
	void reschedulingOntoAnotherResourceChecksThatResourcesDiary() throws Exception {
		Instant start = freshDay();
		long mine = confirmedAt(start, plus(start, 30));
		confirmedAt(start, plus(start, 30), room());

		Reply reply = reschedule(mine, slot(start, plus(start, 30), room()));

		assertThat(reply.status()).isEqualTo(409);
		assertThat(body(reply).get("code").asString()).isEqualTo(CLASH);
	}

	// --- two owners at once ----------------------------------------------------------------------------------------

	// Fires every call at the same moment, from different threads, and gives back the status each one got.
	private <T> List<T> atTheSameTime(List<Callable<T>> calls) throws Exception {
		ExecutorService pool = Executors.newFixedThreadPool(calls.size());
		try {
			CountDownLatch ready = new CountDownLatch(calls.size());
			CountDownLatch go = new CountDownLatch(1);
			List<Future<T>> replies = new ArrayList<>();
			for (Callable<T> call : calls) {
				replies.add(pool.submit(() -> {
					ready.countDown();
					go.await();
					return call.call();
				}));
			}
			ready.await();
			go.countDown();
			List<T> results = new ArrayList<>();
			for (Future<T> reply : replies) {
				results.add(reply.get(60, TimeUnit.SECONDS));
			}
			return results;
		} finally {
			pool.shutdownNow();
		}
	}

	@Test
	void whenSeveralRequestsAreConfirmedIntoTheSameTimeAtOnceExactlyOneSucceeds() throws Exception {
		int threads = 6;
		for (int round = 0; round < 5; round++) {
			Instant start = freshDay();
			List<Callable<Reply>> calls = new ArrayList<>();
			for (int i = 0; i < threads; i++) {
				long id = requestFor(start);
				calls.add(() -> confirm(id, slot(start, plus(start, 60))));
			}

			List<Reply> replies = atTheSameTime(calls);

			List<Integer> statuses = replies.stream().map(Reply::status).toList();
			assertThat(statuses.stream().filter(status -> status == 200).count()).as("round %d: %s", round, statuses).isEqualTo(1);
			assertThat(statuses.stream().filter(status -> status == 409).count()).as("round %d: %s", round, statuses).isEqualTo(threads - 1);
			assertThat(jdbc.queryForObject("""
					SELECT count(*) FROM appointments WHERE status = 'CONFIRMED' AND confirmed_start = ?""", Long.class, utc(start)))
					.as("round %d: only one holds the time", round).isEqualTo(1);
			// The resource lock makes each loser check the diary after the winner has finished, so it is told what is there. If
			// the lock were missing, only the database constraint would stop them, and its words are the generic ones.
			for (Reply reply : replies) {
				if (reply.status() == 409) {
					assertThat(body(reply).get("code").asString()).isEqualTo(CLASH);
					assertThat(body(reply).get("message").asString()).as("round %d", round).contains("is already booked from");
				}
			}
		}
	}

	@Test
	void whenOverlappingTimesAreConfirmedAtOnceStillOnlyOneSucceeds() throws Exception {
		int threads = 4;
		for (int round = 0; round < 3; round++) {
			Instant start = freshDay();
			List<Callable<Integer>> calls = new ArrayList<>();
			for (int i = 0; i < threads; i++) {
				long id = requestFor(start);
				int shift = i * 15;
				calls.add(() -> confirm(id, slot(plus(start, shift), plus(start, shift + 60))).status());
			}

			List<Integer> statuses = atTheSameTime(calls);

			assertThat(statuses.stream().filter(status -> status == 200).count()).as("round %d: %s", round, statuses).isEqualTo(1);
		}
	}

	@Test
	void whenTheSameRequestIsConfirmedAtOnceExactlyOneSucceedsAndTheRestAreToldItIsAlreadyConfirmed() throws Exception {
		int threads = 6;
		for (int round = 0; round < 3; round++) {
			long id = requested();
			List<Callable<Integer>> calls = new ArrayList<>();
			for (int i = 0; i < threads; i++) {
				calls.add(() -> confirm(id, Map.of()).status());
			}

			List<Integer> statuses = atTheSameTime(calls);

			assertThat(statuses.stream().filter(status -> status == 200).count()).as("round %d: %s", round, statuses).isEqualTo(1);
			assertThat(statuses.stream().filter(status -> status == 409).count()).as("round %d: %s", round, statuses).isEqualTo(threads - 1);
		}
	}

	@Test
	void aConfirmAndARescheduleRacingForTheSameTimeLeaveOneOfThem() throws Exception {
		for (int round = 0; round < 3; round++) {
			Instant target = freshDay();
			Instant elsewhere = freshDay();
			long toConfirm = requestFor(target);
			long toMove = confirmedAt(elsewhere, plus(elsewhere, 60));
			List<Callable<Integer>> calls = List.of(() -> confirm(toConfirm, slot(target, plus(target, 60))).status(),
					() -> reschedule(toMove, slot(target, plus(target, 60))).status());

			List<Integer> statuses = atTheSameTime(calls);

			assertThat(statuses.stream().filter(status -> status == 200).count()).as("round %d: %s", round, statuses).isEqualTo(1);
			assertThat(jdbc.queryForObject("""
					SELECT count(*) FROM appointments WHERE status = 'CONFIRMED' AND confirmed_start = ?""", Long.class, utc(target)))
					.isEqualTo(1);
		}
	}

}
