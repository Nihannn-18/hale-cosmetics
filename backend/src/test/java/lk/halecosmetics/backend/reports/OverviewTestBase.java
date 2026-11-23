package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// Shared set-up for the overview tests (GET /admin/overview/...): what the owner's overview reads beyond the summary. The database also
// holds rows from other tests, so a test either reads a figure before and after it makes something and looks at the difference, or
// puts what it makes in a year or a month no other test uses (2020), or gives it a creation time older than anything else (1990) so it is
// first in a "longest waiting first" list. Test data is named "Zz Test ..." (as in the billing tests, whose base this extends).
abstract class OverviewTestBase extends SummaryTestBase {

	protected static final String OVERVIEW = "/api/v1/admin/overview";
	protected static final List<String> PATHS = List.of("/attention", "/sales", "/best-sellers", "/activity", "/order-status");

	protected JsonNode overview(String path) throws Exception {
		Reply reply = ownerGet(OVERVIEW + path);
		assertThat(reply.status()).as(path + ": " + reply.body()).isEqualTo(200);
		return body(reply);
	}

	protected static List<String> keysOf(JsonNode object) {
		return new ArrayList<>(object.propertyNames());
	}

	// An invoice raised on a given day (the API raises it today).
	protected void issuedOn(long invoiceId, String date) {
		jdbc.update("UPDATE invoices SET issue_date = ?::date WHERE id = ?", date, invoiceId);
	}

	// A row created at a given moment, to place it in a list or a week.
	protected void createdAt(String table, long id, String instant) {
		jdbc.update("UPDATE " + table + " SET created_at = ?::timestamptz WHERE id = ?", instant, id);
	}

	// The reference numbers, in order, of a group of the attention answer.
	protected static List<String> referencesIn(JsonNode items, String field) {
		List<String> references = new ArrayList<>();
		items.forEach(item -> references.add(item.get(field).asString()));
		return references;
	}

	protected static long groupCount(JsonNode attention, String group) {
		return attention.get(group).get("count").asLong();
	}

	// The refNo of an appointment and the orderNo of an order, as the tests need them to find their own rows in a list.
	protected String refOf(long appointmentId) {
		return jdbc.queryForObject("SELECT ref_no FROM appointments WHERE id = ?", String.class, appointmentId);
	}

	protected String orderNoOf(long orderId) {
		return jdbc.queryForObject("SELECT order_no FROM orders WHERE id = ?", String.class, orderId);
	}

}
