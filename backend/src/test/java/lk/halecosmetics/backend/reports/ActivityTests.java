package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

// GET /admin/overview/activity: how busy the shop has been, week by week (Monday to Sunday in Colombo): the orders placed (not the
// cancelled ones) and the appointments held (confirmed or completed, by the time they were confirmed for). Counts only.
class ActivityTests extends OverviewTestBase {

	private static final String ACTIVITY = "/activity";

	private static LocalDate thisMonday() {
		return todayInColombo().with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
	}

	// A moment on a Colombo day, as the instant the database stores.
	private static String colombo(LocalDate day, int hour, int minute) {
		return day.atTime(LocalTime.of(hour, minute)).atZone(COLOMBO).toInstant().toString();
	}

	private static JsonNode week(JsonNode activity, LocalDate monday) {
		for (JsonNode week : activity.get("weeks")) {
			if (week.get("weekStart").asString().equals(monday.toString())) {
				return week;
			}
		}
		throw new AssertionError("no week " + monday);
	}

	// --- the shape ---------------------------------------------------------------------------------------------------------------

	@Test
	void givesEightWeeksOldestFirstAndTheCurrentWeekLastEachStartingOnAMonday() throws Exception {
		JsonNode weeks = overview(ACTIVITY).get("weeks");

		assertThat(weeks).hasSize(8);
		assertThat(weeks.get(7).get("weekStart").asString()).isEqualTo(thisMonday().toString());
		for (int index = 0; index < 8; index++) {
			LocalDate start = LocalDate.parse(weeks.get(index).get("weekStart").asString());
			assertThat(start.getDayOfWeek()).isEqualTo(DayOfWeek.MONDAY);
			assertThat(start).isEqualTo(thisMonday().minusWeeks(7 - index));
			assertThat(keysOf(weeks.get(index))).containsExactlyInAnyOrder("weekStart", "orders", "appointments");
			assertThat(weeks.get(index).get("orders").isIntegralNumber()).isTrue();
		}
	}

	@Test
	void givesAsManyWeeksAsAskedFromOneToTwentySix() throws Exception {
		assertThat(overview(ACTIVITY + "?weeks=1").get("weeks")).hasSize(1);
		assertThat(overview(ACTIVITY + "?weeks=26").get("weeks")).hasSize(26);
	}

	@Test
	void aNumberOfWeeksThatIsNotValidIsToldAndNotGuessed() throws Exception {
		for (String weeks : List.of("0", "27", "-1", "abc")) {
			assertThat(ownerGet(OVERVIEW + ACTIVITY + "?weeks=" + weeks).status()).as(weeks).isEqualTo(400);
		}
	}

	// --- orders ------------------------------------------------------------------------------------------------------------------

	@Test
	void countsAnOrderInTheColomboWeekItWasPlacedInAndNotACancelledOne() throws Exception {
		JsonNode before = overview(ACTIVITY);
		long late = anOrder("PLACED");
		long early = anOrder("COMPLETED");
		long cancelled = anOrder("CANCELLED");
		// Sunday night in Colombo is last week, a half past midnight on the Monday is this week, however UTC dates them.
		createdAt("orders", late, colombo(thisMonday().minusDays(1), 23, 30));
		createdAt("orders", early, colombo(thisMonday(), 0, 30));
		createdAt("orders", cancelled, colombo(thisMonday(), 9, 0));

		JsonNode after = overview(ACTIVITY);

		LocalDate lastMonday = thisMonday().minusWeeks(1);
		assertThat(week(after, lastMonday).get("orders").asLong() - week(before, lastMonday).get("orders").asLong()).isEqualTo(1);
		assertThat(week(after, thisMonday()).get("orders").asLong() - week(before, thisMonday()).get("orders").asLong()).isEqualTo(1);
	}

	@Test
	void anOrderOlderThanTheWeeksAskedForIsNotCounted() throws Exception {
		long old = anOrder("PLACED");
		createdAt("orders", old, colombo(thisMonday().minusWeeks(10), 12, 0));
		long total = 0;
		for (JsonNode week : overview(ACTIVITY).get("weeks")) {
			total += week.get("orders").asLong();
		}
		jdbc.update("DELETE FROM order_items WHERE order_id = ?", old);
		jdbc.update("DELETE FROM orders WHERE id = ?", old);

		long without = 0;
		for (JsonNode week : overview(ACTIVITY).get("weeks")) {
			without += week.get("orders").asLong();
		}

		assertThat(total).isEqualTo(without);
	}

	// --- appointments ------------------------------------------------------------------------------------------------------------

	@Test
	void countsTheConfirmedAndCompletedAppointmentsByTheTimeTheyWereConfirmedFor() throws Exception {
		JsonNode before = overview(ACTIVITY);
		LocalDate lastMonday = thisMonday().minusWeeks(2);
		java.time.OffsetDateTime start = java.time.OffsetDateTime.parse(colombo(lastMonday.plusDays(1), 10, 0));
		appointmentAt(customer(), "CONFIRMED", start, 30);
		appointmentAt(customer(), "COMPLETED", start.plusHours(2), 30);
		appointmentAt(customer(), "REQUESTED", start.plusHours(4), 30);
		appointmentAt(customer(), "CANCELLED", start.plusHours(5), 30);

		JsonNode after = overview(ACTIVITY);

		assertThat(week(after, lastMonday).get("appointments").asLong() - week(before, lastMonday).get("appointments").asLong()).isEqualTo(2);
	}

	@Test
	void showsNoProfitCostOrUsageFigure() throws Exception {
		String whole = ownerGet(OVERVIEW + ACTIVITY).body().toLowerCase();

		for (String word : List.of("profit", "margin", "cost", "revenue", "sales", "usage")) {
			assertThat(whole).as(word).doesNotContain(word);
		}
	}

}
