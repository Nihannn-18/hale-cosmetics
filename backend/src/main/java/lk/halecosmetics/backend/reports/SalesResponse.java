package lk.halecosmetics.backend.reports;

import java.math.BigDecimal;
import java.util.List;

// What the shop has sold, month by month, for the overview's sales figures and chart. Sales are the totals of the live (not void)
// invoices by the day they were raised, split into products (invoices raised from orders) and treatments (invoices raised from
// appointments); an invoice is a sale and not a payment (R4), so `received` is what the owner has recorded as paid, by the day it was
// paid. These are sales totals only: no profit figure is made (R6), and the totals are the ones stored on the invoices (R7).
public record SalesResponse(int year, List<Month> months, Month thisMonth, Month lastMonth) {

	// `month` is "2026-11". `total` is products plus treatments.
	public record Month(String month, BigDecimal products, BigDecimal treatments, BigDecimal total, BigDecimal received) {
	}

}
