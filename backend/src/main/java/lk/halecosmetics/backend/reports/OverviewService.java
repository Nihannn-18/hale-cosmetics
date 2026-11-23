package lk.halecosmetics.backend.reports;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.billing.InvoiceRepository;
import lk.halecosmetics.backend.billing.PaymentRepository;
import lk.halecosmetics.backend.booking.AppointmentRepository;
import lk.halecosmetics.backend.booking.AppointmentStatus;
import lk.halecosmetics.backend.catalog.ProductRepository;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.inventory.RawMaterial;
import lk.halecosmetics.backend.inventory.RawMaterialRepository;
import lk.halecosmetics.backend.orders.OrderRepository;
import lk.halecosmetics.backend.orders.OrderStatus;

// What the owner's overview reads beyond the summary: what needs her now, what has been sold, what sold best, how busy the shop has been
// and where the orders stand. Each figure is worked out by the database from the tables themselves, in a fixed number of queries
// whatever the shop holds. Nothing here is ever written. Sales are the totals of live invoices (an invoice is not a payment, R4; the
// totals are the stored ones, R7), and no profit, cost of goods or usage figure is made (R5, R6).
@Service
@Transactional(readOnly = true)
public class OverviewService {

	// The business day, week and month are the Colombo ones.
	private static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");
	private static final BigDecimal NOTHING = new BigDecimal("0.00");

	// How many of each group the "needs you now" list brings, the longest waiting first; the group's count says how many there are in all.
	static final int ITEMS = 5;
	static final int DEFAULT_WEEKS = 8;
	static final int MOST_WEEKS = 26;
	static final int DEFAULT_BEST_SELLERS = 5;
	static final int MOST_BEST_SELLERS = 10;
	// Orders that are finished (completed or cancelled) count in "where the orders stand" for this many days.
	static final int FINISHED_DAYS = 30;

	private final AppointmentRepository appointments;
	private final OrderRepository orders;
	private final InvoiceRepository invoices;
	private final PaymentRepository payments;
	private final RawMaterialRepository materials;
	private final ProductRepository products;

	OverviewService(AppointmentRepository appointments, OrderRepository orders, InvoiceRepository invoices, PaymentRepository payments,
			RawMaterialRepository materials, ProductRepository products) {
		this.appointments = appointments;
		this.orders = orders;
		this.invoices = invoices;
		this.payments = payments;
		this.materials = materials;
		this.products = products;
	}

	// ---- what needs her now -------------------------------------------------------------------------------------------------------------

	public AttentionResponse attention() {
		Instant now = Instant.now();

		var requests = new AttentionResponse.Group<>(appointments.countByStatus(AppointmentStatus.REQUESTED),
				appointments.oldestRequested(ITEMS).stream()
						.map(row -> new AttentionResponse.Request(row.getId(), row.getRefNo(), row.getCustomerName(), row.getType(),
								row.getServiceName(), row.getRequestedStart(), row.getSince()))
						.toList());

		var newOrders = new AttentionResponse.Group<>(orders.countByStatus(OrderStatus.PLACED),
				orders.oldestWithStatus("PLACED", ITEMS).stream()
						.map(row -> new AttentionResponse.NewOrder(row.getId(), row.getOrderNo(), row.getCustomerName(), money(row.getTotal()),
								row.getFulfilment(), row.getSince()))
						.toList());

		var passed = new AttentionResponse.Group<>(appointments.countPassedConfirmed(now, AppointmentStatus.CONFIRMED),
				appointments.oldestPassedConfirmed(now, ITEMS).stream()
						.map(row -> new AttentionResponse.Passed(row.getId(), row.getRefNo(), row.getCustomerName(), row.getType(),
								row.getServiceName(), row.getConfirmedStart(), row.getConfirmedEnd()))
						.toList());

		// An order is Ready (collection) or Dispatched (delivery); its status says which.
		var inProgress = new AttentionResponse.Group<>(orders.countInProgress(), orders.oldestInProgress(ITEMS).stream()
				.map(row -> new AttentionResponse.InProgress(row.getId(), row.getOrderNo(), row.getCustomerName(),
						row.getStatus(), row.getFulfilment(), money(row.getTotal()), row.getSince()))
				.toList());

		InvoiceRepository.Outstanding owed = invoices.outstanding();
		var unpaid = new AttentionResponse.Unpaid(owed.getCount(), money(owed.getAmount()), invoices.oldestUnpaid(ITEMS).stream()
				.map(row -> new AttentionResponse.UnpaidInvoice(row.getId(), row.getInvoiceNo(), row.getCustomerName(), row.getIssueDate(),
						money(row.getTotal()), money(row.getTotal().subtract(row.getPaid())), row.getStatus()))
				.toList());

		var notInvoiced = notInvoiced();

		List<RawMaterial> low = materials.findLowStock(Sort.by("name").ascending());
		var lowMaterials = new AttentionResponse.Group<>(low.size(), low.stream().limit(ITEMS)
				.map(material -> new AttentionResponse.Material(material.getId(), material.getName(), material.getUnit(),
						material.getCurrentStock(), material.getLowStockThreshold()))
				.toList());

		var outOfStock = new AttentionResponse.Group<>(products.countByActiveTrueAndInStockFalse(),
				products.findByActiveTrueAndInStockFalse(Sort.by("name").ascending(), Limit.of(ITEMS)).stream()
						.map(product -> new AttentionResponse.Product(product.getId(), product.getName()))
						.toList());

		return new AttentionResponse(requests, newOrders, passed, inProgress, unpaid, notInvoiced, lowMaterials, outOfStock);
	}

	// Completed orders and appointments with no live invoice, the longest finished first, the two kinds in one list.
	private AttentionResponse.Group<AttentionResponse.NotInvoiced> notInvoiced() {
		List<AttentionResponse.NotInvoiced> items = new ArrayList<>();
		orders.oldestCompletedWithoutInvoice(ITEMS)
				.forEach(row -> items.add(new AttentionResponse.NotInvoiced("ORDER", row.getId(), row.getOrderNo(), row.getCustomerName(), row.getSince())));
		appointments.oldestCompletedWithoutInvoice(ITEMS)
				.forEach(row -> items.add(new AttentionResponse.NotInvoiced("APPOINTMENT", row.getId(), row.getRefNo(), row.getCustomerName(), row.getSince())));
		items.sort(Comparator.comparing(AttentionResponse.NotInvoiced::finishedAt).thenComparing(AttentionResponse.NotInvoiced::id));
		return new AttentionResponse.Group<>(orders.countCompletedWithoutInvoice() + appointments.countCompletedWithoutInvoice(),
				items.stream().limit(ITEMS).toList());
	}

	// ---- sales ---------------------------------------------------------------------------------------------------------------------------

	// The twelve months of a year (this one when left out) with what was sold and what was received in each, and this month and last
	// month on their own (always the current ones in Colombo, whatever the year asked for).
	public SalesResponse sales(Integer year) {
		LocalDate today = LocalDate.now(COLOMBO);
		int chosen = year == null ? today.getYear() : year;
		if (chosen < 2000 || chosen > 2100) {
			throw new InvalidRequestException("year", "Choose a year from 2000 to 2100.");
		}

		Map<String, InvoiceRepository.MonthSales> sold = new HashMap<>();
		invoices.salesByMonth(LocalDate.of(chosen, 1, 1), LocalDate.of(chosen + 1, 1, 1)).forEach(row -> sold.put(row.getMonth(), row));
		Map<String, BigDecimal> received = new HashMap<>();
		payments.receivedByMonth(LocalDate.of(chosen, 1, 1), LocalDate.of(chosen + 1, 1, 1)).forEach(row -> received.put(row.getMonth(), row.getAmount()));

		List<SalesResponse.Month> months = new ArrayList<>();
		for (int month = 1; month <= 12; month++) {
			String key = YearMonth.of(chosen, month).toString();
			months.add(month(key, sold.get(key), received.get(key)));
		}

		YearMonth current = YearMonth.from(today);
		YearMonth previous = current.minusMonths(1);
		Map<String, InvoiceRepository.MonthSales> recentSold = new HashMap<>();
		invoices.salesByMonth(previous.atDay(1), current.plusMonths(1).atDay(1)).forEach(row -> recentSold.put(row.getMonth(), row));
		Map<String, BigDecimal> recentReceived = new HashMap<>();
		payments.receivedByMonth(previous.atDay(1), current.plusMonths(1).atDay(1)).forEach(row -> recentReceived.put(row.getMonth(), row.getAmount()));

		return new SalesResponse(chosen, months, month(current.toString(), recentSold.get(current.toString()), recentReceived.get(current.toString())),
				month(previous.toString(), recentSold.get(previous.toString()), recentReceived.get(previous.toString())));
	}

	private static SalesResponse.Month month(String key, InvoiceRepository.MonthSales sold, BigDecimal received) {
		BigDecimal products = sold == null ? NOTHING : money(sold.getProducts());
		BigDecimal treatments = sold == null ? NOTHING : money(sold.getTreatments());
		return new SalesResponse.Month(key, products, treatments, products.add(treatments), received == null ? NOTHING : money(received));
	}

	// ---- best sellers --------------------------------------------------------------------------------------------------------------------

	public BestSellersResponse bestSellers(String month, Integer size) {
		YearMonth chosen = month == null ? YearMonth.now(COLOMBO) : ReportService.parse("month", month);
		int limit = size == null ? DEFAULT_BEST_SELLERS : size;
		if (limit < 1 || limit > MOST_BEST_SELLERS) {
			throw new InvalidRequestException("size", "Ask for 1 to " + MOST_BEST_SELLERS + " best sellers.");
		}
		List<BestSellersResponse.Item> items = invoices.bestSellers(chosen.atDay(1), chosen.plusMonths(1).atDay(1), limit).stream()
				.map(row -> new BestSellersResponse.Item(row.getName(), row.getKind(), row.getQuantity(), money(row.getAmount())))
				.toList();
		return new BestSellersResponse(chosen.toString(), items);
	}

	// ---- how busy ------------------------------------------------------------------------------------------------------------------------

	public ActivityResponse activity(Integer weeks) {
		int count = weeks == null ? DEFAULT_WEEKS : weeks;
		if (count < 1 || count > MOST_WEEKS) {
			throw new InvalidRequestException("weeks", "Ask for 1 to " + MOST_WEEKS + " weeks.");
		}
		LocalDate thisWeek = LocalDate.now(COLOMBO).with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
		LocalDate first = thisWeek.minusWeeks(count - 1L);
		Instant from = first.atStartOfDay(COLOMBO).toInstant();
		Instant to = thisWeek.plusWeeks(1).atStartOfDay(COLOMBO).toInstant();

		Map<LocalDate, Long> placed = new HashMap<>();
		orders.placedByWeek(from, to).forEach(row -> placed.put(row.getWeek(), row.getTotal()));
		Map<LocalDate, Long> held = new HashMap<>();
		appointments.heldByWeek(from, to).forEach(row -> held.put(row.getWeek(), row.getTotal()));

		List<ActivityResponse.Week> result = new ArrayList<>();
		for (LocalDate week = first; !week.isAfter(thisWeek); week = week.plusWeeks(1)) {
			result.add(new ActivityResponse.Week(week, placed.getOrDefault(week, 0L), held.getOrDefault(week, 0L)));
		}
		return new ActivityResponse(result);
	}

	// ---- where the orders stand ----------------------------------------------------------------------------------------------------------

	public OrderStatusResponse orderStatus() {
		Map<String, Long> counts = new HashMap<>();
		orders.countByStatusSince(Instant.now().minus(FINISHED_DAYS, ChronoUnit.DAYS)).forEach(row -> counts.put(row.getStatus(), row.getTotal()));
		return new OrderStatusResponse(FINISHED_DAYS, counts.getOrDefault("PLACED", 0L), counts.getOrDefault("CONFIRMED", 0L),
				counts.getOrDefault("READY", 0L), counts.getOrDefault("DISPATCHED", 0L), counts.getOrDefault("COMPLETED", 0L),
				counts.getOrDefault("CANCELLED", 0L));
	}

	// Money is always shown with two decimals ("0.00", not "0").
	private static BigDecimal money(BigDecimal amount) {
		return amount.setScale(2);
	}

}
