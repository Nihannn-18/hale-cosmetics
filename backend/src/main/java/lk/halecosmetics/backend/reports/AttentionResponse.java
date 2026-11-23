package lk.halecosmetics.backend.reports;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

// What needs the owner now (the overview's "Needs you now"): eight groups, each with how many there are in all and the first few,
// the one that has waited longest first, so she meets the oldest problem first. Everything is read from the tables themselves; nothing
// here is ever written (A17), and no profit or cost figure is made (R6).
public record AttentionResponse(
		Group<Request> appointmentRequests,
		Group<NewOrder> ordersToConfirm,
		Group<Passed> appointmentsToComplete,
		Group<InProgress> ordersInProgress,
		Unpaid unpaidInvoices,
		Group<NotInvoiced> notInvoiced,
		Group<Material> lowMaterials,
		Group<Product> outOfStockProducts) {

	public record Group<T>(long count, List<T> items) {
	}

	// An appointment request nobody has answered. `waitingSince` is when it was sent.
	public record Request(long id, String refNo, String customerName, String type, String serviceName, Instant requestedStart,
			Instant waitingSince) {
	}

	// A new order nobody has confirmed. `placedAt` is when it was placed.
	public record NewOrder(long id, String orderNo, String customerName, BigDecimal total, String fulfilment, Instant placedAt) {
	}

	// A confirmed appointment whose time has passed and that is not marked completed.
	public record Passed(long id, String refNo, String customerName, String type, String serviceName, Instant confirmedStart,
			Instant confirmedEnd) {
	}

	// An order that is Ready or Dispatched and not yet Completed. `since` is when it reached that step.
	public record InProgress(long id, String orderNo, String customerName, String status, String fulfilment, BigDecimal total,
			Instant since) {
	}

	// Live invoices that still owe something (rule R4: an invoice is not a payment), the oldest first.
	public record Unpaid(long count, BigDecimal amountOutstanding, List<UnpaidInvoice> items) {
	}

	public record UnpaidInvoice(long id, String invoiceNo, String customerName, LocalDate issueDate, BigDecimal total, BigDecimal balance,
			String status) {
	}

	// A completed order or appointment with no live invoice, which the sales figures would leave out. `kind` is ORDER or APPOINTMENT.
	public record NotInvoiced(String kind, long id, String reference, String customerName, Instant finishedAt) {
	}

	public record Material(long id, String name, String unit, BigDecimal currentStock, BigDecimal lowStockThreshold) {
	}

	// A product a customer can see on the shop but cannot buy.
	public record Product(long id, String name) {
	}

}
