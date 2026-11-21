package lk.halecosmetics.backend.reports;

import java.time.Instant;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.billing.AdminBillingTestBase;
import tools.jackson.databind.JsonNode;

// Shared set-up for the dashboard summary tests: the summary counts what is in the whole database, which holds rows from other tests
// too, so every test reads the summary before and after it makes something and looks at the difference. Test data is named "Zz Test
// ..." (as in the billing tests, whose base this extends).
abstract class SummaryTestBase extends AdminBillingTestBase {

	protected static final String SUMMARY = "/api/v1/admin/summary";
	protected static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");

	@AfterEach
	void removeTheMaterialsTheSummaryTestsMade() {
		jdbc.update("DELETE FROM raw_materials WHERE name LIKE 'Zz Test%'");
	}

	protected JsonNode summary() throws Exception {
		Reply reply = ownerGet(SUMMARY);
		org.assertj.core.api.Assertions.assertThat(reply.status()).as(reply.body()).isEqualTo(200);
		return body(reply);
	}

	// The number under a name in the summary.
	protected static long count(JsonNode summary, String name) {
		return summary.get(name).asLong();
	}

	protected static String outstanding(JsonNode summary) {
		return summary.get("unpaidInvoices").get("amountOutstanding").asString();
	}

	protected static long unpaidCount(JsonNode summary) {
		return summary.get("unpaidInvoices").get("count").asLong();
	}

	// A raw material straight into the database, with the stock and the minimum given.
	protected long material(String name, String stock, String minimum, boolean active) {
		return jdbc.queryForObject("""
				INSERT INTO raw_materials (name, unit, low_stock_threshold, current_stock, active)
				VALUES (?, 'g', ?::numeric, ?::numeric, ?) RETURNING id""", Long.class, name, minimum, stock, active);
	}

	// An appointment confirmed (or in another status) for a time of the day in Colombo, with a length in minutes. The staff member's
	// diary must not clash (rule R3's constraint), so the tests keep their times apart. The reference is random (as in the booking
	// tests' base), because references must be unique across every row the other tests have left in the shared database: a short
	// number made from the clock repeated within a full run and failed it.
	protected long appointmentAt(long customerId, String status, OffsetDateTime start, int minutes) {
		boolean confirmed = status.equals("CONFIRMED") || status.equals("COMPLETED");
		return jdbc.queryForObject("""
				INSERT INTO appointments (ref_no, customer_id, type, service_id, requested_start, confirmed_start, confirmed_end, resource_id, status)
				VALUES (?, ?, 'CONSULTATION', NULL, ?, ?, ?, ?, ?) RETURNING id""", Long.class,
				"BKG-S" + UUID.randomUUID().toString().substring(0, 8).toUpperCase(), customerId, start, confirmed ? start : null,
				confirmed ? start.plusMinutes(minutes) : null,
				confirmed ? jdbc.queryForObject("SELECT id FROM resources WHERE type = 'STAFF' ORDER BY id LIMIT 1", Long.class) : null, status);
	}

	protected static LocalDate today() {
		return LocalDate.now(COLOMBO);
	}

	// A moment on a Colombo day (days from today), at the hour and minute given.
	protected static OffsetDateTime colomboAt(int daysFromToday, int hour, int minute) {
		return today().plusDays(daysFromToday).atTime(hour, minute).atZone(COLOMBO).toOffsetDateTime().withOffsetSameInstant(ZoneOffset.UTC);
	}

	protected static Instant instant(OffsetDateTime time) {
		return time.toInstant();
	}

}
