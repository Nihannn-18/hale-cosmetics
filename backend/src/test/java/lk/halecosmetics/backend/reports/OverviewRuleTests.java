package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.regex.Pattern;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.JsonNode;

// The rules the overview must keep. R4: an invoice is not a payment (a sale is counted when it is invoiced, what was received when it was
// paid). R5: purchases are not consumption (nothing here is about using materials up). R6: sales are not profit (sales and purchase totals
// only, and no figure or field is about profit, margin, cost of goods or gross and net). R7: the totals are the stored ones, so a price that
// changes later changes nothing already sold.
class OverviewRuleTests extends OverviewTestBase {

	// R6 and R5: no field name of any answer is about profit, margin, cost of goods, usage, or gross and net.
	@Test
	void noFieldOfAnyAnswerIsAboutProfitMarginCostOfGoodsOrUsage() throws Exception {
		Pattern forbidden = Pattern.compile("profit|margin|cogs|costofgoods|usage|consum|gross|net(?!w)|loss|expenditure", Pattern.CASE_INSENSITIVE);
		for (String path : PATHS) {
			assertThat(fieldNames(overview(path))).as(path).noneMatch(name -> forbidden.matcher(name).find());
		}
	}

	// R6: there is no endpoint for profit, margin or usage under the overview, and the sales ones have no profit twin.
	@Test
	void thereIsNoEndpointForProfitMarginOrUsage() throws Exception {
		for (String path : List.of("/profit", "/margin", "/usage", "/consumption", "/cost-of-goods", "/sales/profit", "/sales/net", "/gross")) {
			assertThat(ownerGet(OVERVIEW + path).status()).as(path).isIn(404, 405);
		}
	}

	// R4: an invoice is a sale the day it is raised; nothing is received until the owner records a payment.
	@Test
	void anInvoiceIsASaleButNothingIsReceivedUntilAPaymentIsRecorded() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		issuedOn(invoice, "2020-10-10");

		JsonNode october = month(overview("/sales?year=2020"), "2020-10");
		assertThat(new BigDecimal(october.get("total").asString())).isEqualByComparingTo("2000.00");
		assertThat(new BigDecimal(october.get("received").asString())).isEqualByComparingTo("0.00");

		pay(invoice, "CASH", "2000.00");
		jdbc.update("UPDATE payments SET paid_on = '2020-10-12' WHERE invoice_id = ?", invoice);
		assertThat(new BigDecimal(month(overview("/sales?year=2020"), "2020-10").get("received").asString())).isEqualByComparingTo("2000.00");
	}

	// R7: the totals are the ones stored on the invoice and its lines, so changing the product's price afterwards changes nothing sold.
	@Test
	void aPriceThatChangesLaterChangesNothingThatWasSold() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Zz Test Price", "2000.00", 1)));
		issuedOn(invoice, "2020-12-10");
		long product = jdbc.queryForObject("SELECT min(id) FROM products", Long.class);
		BigDecimal original = jdbc.queryForObject("SELECT price FROM products WHERE id = ?", BigDecimal.class, product);
		try {
			jdbc.update("UPDATE products SET price = 99999 WHERE id = ?", product);

			assertThat(new BigDecimal(month(overview("/sales?year=2020"), "2020-12").get("total").asString())).isEqualByComparingTo("2000.00");
			assertThat(overview("/best-sellers?month=2020-12").get("items").get(0).get("amount").asString()).isEqualTo("2000.00");
		} finally {
			jdbc.update("UPDATE products SET price = ? WHERE id = ?", original, product);
		}
	}

	private static JsonNode month(JsonNode sales, String key) {
		for (JsonNode month : sales.get("months")) {
			if (month.get("month").asString().equals(key)) {
				return month;
			}
		}
		throw new AssertionError("no month " + key);
	}

	// Every field name in an answer, however deep.
	private static List<String> fieldNames(JsonNode node) {
		java.util.ArrayList<String> names = new java.util.ArrayList<>();
		collect(node, names);
		return names;
	}

	private static void collect(JsonNode node, List<String> names) {
		if (node.isObject()) {
			for (String name : node.propertyNames()) {
				names.add(name);
				collect(node.get(name), names);
			}
		} else if (node.isArray()) {
			node.forEach(child -> collect(child, names));
		}
	}

}
