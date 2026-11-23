package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

// GET /admin/overview/order-status: where the orders stand. Every order that is still open is counted whatever its age; the finished ones
// (completed or cancelled) only for the last 30 days, so the picture is of the shop now and not of all time.
class OrderStatusTests extends OverviewTestBase {

	private static final String STATUS = "/order-status";

	private static long of(JsonNode status, String field) {
		return status.get(field).asLong();
	}

	@Test
	void holdsTheSixStatusesAndHowManyDaysTheFinishedOnesCountFor() throws Exception {
		JsonNode status = overview(STATUS);

		assertThat(keysOf(status)).containsExactlyInAnyOrder("finishedDays", "placed", "confirmed", "ready", "dispatched", "completed", "cancelled");
		assertThat(status.get("finishedDays").asInt()).isEqualTo(30);
		for (String field : List.of("placed", "confirmed", "ready", "dispatched", "completed", "cancelled")) {
			assertThat(status.get(field).isIntegralNumber()).as(field).isTrue();
			assertThat(of(status, field)).as(field).isGreaterThanOrEqualTo(0);
		}
	}

	@Test
	void countsEveryOrderInItsOwnStatus() throws Exception {
		JsonNode before = overview(STATUS);
		for (String status : List.of("PLACED", "PLACED", "CONFIRMED", "READY", "READY", "READY", "DISPATCHED", "COMPLETED", "CANCELLED", "CANCELLED")) {
			anOrder(status);
		}

		JsonNode after = overview(STATUS);

		assertThat(of(after, "placed") - of(before, "placed")).isEqualTo(2);
		assertThat(of(after, "confirmed") - of(before, "confirmed")).isEqualTo(1);
		assertThat(of(after, "ready") - of(before, "ready")).isEqualTo(3);
		assertThat(of(after, "dispatched") - of(before, "dispatched")).isEqualTo(1);
		assertThat(of(after, "completed") - of(before, "completed")).isEqualTo(1);
		assertThat(of(after, "cancelled") - of(before, "cancelled")).isEqualTo(2);
	}

	@Test
	void anOpenOrderCountsHoweverOldAndAFinishedOneOnlyWithinThirtyDays() throws Exception {
		JsonNode before = overview(STATUS);
		long oldOpen = anOrder("PLACED");
		long oldDone = anOrder("COMPLETED");
		long recentDone = anOrder("COMPLETED");
		long oldCancelled = anOrder("CANCELLED");
		createdAt("orders", oldOpen, "2020-01-01T00:00:00Z");
		createdAt("orders", oldDone, "2020-01-01T00:00:00Z");
		jdbc.update("UPDATE orders SET completed_at = now() - interval '40 days' WHERE id = ?", oldDone);
		jdbc.update("UPDATE orders SET completed_at = now() - interval '10 days' WHERE id = ?", recentDone);
		createdAt("orders", oldCancelled, "2020-01-01T00:00:00Z");
		jdbc.update("UPDATE orders SET cancelled_at = now() - interval '45 days' WHERE id = ?", oldCancelled);

		JsonNode after = overview(STATUS);

		assertThat(of(after, "placed") - of(before, "placed")).as("open, however old").isEqualTo(1);
		assertThat(of(after, "completed") - of(before, "completed")).as("only the one finished 10 days ago").isEqualTo(1);
		assertThat(of(after, "cancelled") - of(before, "cancelled")).as("cancelled 45 days ago").isEqualTo(0);
	}

	@Test
	void showsNoProfitCostOrUsageFigure() throws Exception {
		String whole = ownerGet(OVERVIEW + STATUS).body().toLowerCase();

		for (String word : List.of("profit", "margin", "cost", "revenue", "sales", "usage")) {
			assertThat(whole).as(word).doesNotContain(word);
		}
	}

}
