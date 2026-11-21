package lk.halecosmetics.backend.reports;

import java.math.BigDecimal;

// The counts behind the dashboard's "Needs your attention" tiles (A17). Counts only: no profit or cost figure appears here (rule R6).
// The details are read from the lists themselves (the calendar for today, the low-stock list, the invoice list).
public record SummaryResponse(
		long appointmentsAwaitingConfirmation,
		long ordersAwaitingConfirmation,
		long lowStockMaterials,
		UnpaidInvoices unpaidInvoices,
		long todaysConfirmedAppointments) {

	// Live invoices that still owe something, and how much they owe in all (Rs., two decimals).
	public record UnpaidInvoices(long count, BigDecimal amountOutstanding) {
	}

}
