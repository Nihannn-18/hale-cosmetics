package lk.halecosmetics.backend.reports;

import java.math.BigDecimal;
import java.util.List;

// What sold best in one month: the lines of the live invoices raised in it, by the name copied onto the line (R7), the biggest amount
// first. `kind` is PRODUCT (an invoice raised from an order) or TREATMENT (raised from an appointment).
public record BestSellersResponse(String month, List<Item> items) {

	public record Item(String name, String kind, long quantity, BigDecimal amount) {
	}

}
