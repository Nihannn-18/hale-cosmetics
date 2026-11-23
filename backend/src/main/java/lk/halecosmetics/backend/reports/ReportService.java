package lk.halecosmetics.backend.reports;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.inventory.RawMaterialPurchaseRepository;

// The owner's report on what was spent buying raw materials. It adds up purchases and nothing else: there is no usage and no
// cost of goods (R5), and no sales or profit figure (R6), because no query here asks for them. The sales figures live in the overview
// (OverviewService), which is a different answer on a different path, so a purchases report can never be read as a profit.
// Read-only: it never changes a purchase.
@Service
@Transactional(readOnly = true)
public class ReportService {

	static final String TITLE = "Raw material purchase expenditure";

	private static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");
	private static final int MOST_MONTHS_TO_COMPARE = 24;
	private static final BigDecimal NOTHING = new BigDecimal("0.00");

	// Four digits for the year (1000 to 2999) and two for the month: "2026-11" and nothing looser, so a typo is told, not guessed.
	private static final Pattern MONTH = Pattern.compile("[12]\\d{3}-(0[1-9]|1[0-2])");

	private final RawMaterialPurchaseRepository purchases;

	public ReportService(RawMaterialPurchaseRepository purchases) {
		this.purchases = purchases;
	}

	// One month by material, beside the month before. Left out, the month is the current one in Colombo.
	public PurchaseReportResponse purchaseReport(String month) {
		YearMonth thisMonth = month == null ? YearMonth.now(COLOMBO) : parse("month", month);
		YearMonth lastMonth = thisMonth.minusMonths(1);

		List<PurchaseReportResponse.Line> lines = purchases
				.findMonthLines(lastMonth.atDay(1), thisMonth.atDay(1), thisMonth.plusMonths(1).atDay(1)).stream()
				.map(ReportService::lineOf).toList();

		BigDecimal total = NOTHING;
		BigDecimal previousTotal = NOTHING;
		for (PurchaseReportResponse.Line line : lines) {
			total = total.add(line.totalCost());
			previousTotal = previousTotal.add(line.previousTotalCost());
		}
		return new PurchaseReportResponse(TITLE, thisMonth.toString(), lastMonth.toString(), lines, total, previousTotal,
				total.subtract(previousTotal));
	}

	private static PurchaseReportResponse.Line lineOf(RawMaterialPurchaseRepository.MonthLine row) {
		BigDecimal totalCost = row.getTotalCost().setScale(2);
		BigDecimal previousTotalCost = row.getPreviousTotalCost().setScale(2);
		return new PurchaseReportResponse.Line(row.getMaterialId(), row.getMaterial(), row.getUnit(), row.getQuantity().setScale(3),
				totalCost, previousTotalCost, totalCost.subtract(previousTotalCost));
	}

	// The total of each month from `from` to `to` (both included), each with its change from the month before. The month before the
	// first one is read too, so the first month has a change as well. A month with no purchases is there with a total of nothing.
	public PurchaseComparisonResponse comparePurchases(String from, String to) {
		YearMonth first = parse("from", from);
		YearMonth last = parse("to", to);
		if (last.isBefore(first)) {
			throw new InvalidRequestException("to", "The last month cannot be before the first.");
		}
		if (first.until(last, java.time.temporal.ChronoUnit.MONTHS) + 1 > MOST_MONTHS_TO_COMPARE) {
			throw new InvalidRequestException("to", "Compare at most " + MOST_MONTHS_TO_COMPARE + " months at a time.");
		}

		Map<String, BigDecimal> spent = new HashMap<>();
		purchases.findMonthTotals(first.minusMonths(1).atDay(1), last.plusMonths(1).atDay(1))
				.forEach(row -> spent.put(row.getYearMonth(), row.getTotal().setScale(2)));

		List<PurchaseComparisonResponse.Month> months = new ArrayList<>();
		BigDecimal before = spent.getOrDefault(first.minusMonths(1).toString(), NOTHING);
		for (YearMonth month = first; !month.isAfter(last); month = month.plusMonths(1)) {
			BigDecimal total = spent.getOrDefault(month.toString(), NOTHING);
			BigDecimal change = total.subtract(before);
			BigDecimal percent = before.signum() == 0 ? null
					: change.multiply(BigDecimal.valueOf(100)).divide(before, 1, RoundingMode.HALF_UP);
			months.add(new PurchaseComparisonResponse.Month(month.toString(), total, change, percent));
			before = total;
		}
		return new PurchaseComparisonResponse(TITLE, months);
	}

	static YearMonth parse(String field, String text) {
		if (!MONTH.matcher(text).matches()) {
			throw new InvalidRequestException(field, "Use a month like 2026-11.");
		}
		return YearMonth.parse(text);
	}

}
