package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.inventory.AdminInventoryTestBase;
import tools.jackson.databind.JsonNode;

// Shared set-up for the report tests: the report is built from purchases, so the helpers make purchases on chosen dates. The
// dates used in the tests are in 2024 and 2025, which no other test writes to, and they are in the past (a purchase cannot be
// dated in the future).
abstract class ReportTestBase extends AdminInventoryTestBase {

	static final String REPORT = "/api/v1/admin/reports/purchases";
	static final String COMPARE = REPORT + "/compare";

	// One purchase on a date, with the quantity and the total typed as they would be from the supplier's invoice.
	protected long buyOn(long material, String date, String quantity, String total) throws Exception {
		Reply reply = buy(material, Map.of("purchaseDate", date, "quantity", quantity, "totalCost", total));
		assertThat(reply.status()).as("purchase on " + date + " of " + total).isEqualTo(201);
		return body(reply).get("id").asLong();
	}

	protected long buyOn(long material, String date, String total) throws Exception {
		return buyOn(material, date, "10", total);
	}

	protected JsonNode report(String month) throws Exception {
		Reply reply = ownerGet(REPORT + "?month=" + month);
		assertThat(reply.status()).as("report for " + month).isEqualTo(200);
		return body(reply);
	}

	// The report's line for one material, or null if it has none.
	protected static JsonNode lineOf(JsonNode report, String material) {
		for (JsonNode line : report.get("lines")) {
			if (line.get("material").asString().equals(material)) {
				return line;
			}
		}
		return null;
	}

	protected static List<String> materialsIn(JsonNode report) {
		List<String> found = new ArrayList<>();
		report.get("lines").forEach(line -> found.add(line.get("material").asString()));
		return found;
	}

}
