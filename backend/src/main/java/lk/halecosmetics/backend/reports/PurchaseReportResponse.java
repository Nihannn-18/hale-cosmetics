package lk.halecosmetics.backend.reports;

import java.math.BigDecimal;
import java.util.List;

// The monthly "Raw material purchase expenditure" report: for each material, this month's spend beside last month's and the
// change. Money is sent as a string with two decimals and the quantity with three. There is nothing here about use, cost of goods
// or profit (rules R5 and R6): it adds up purchases only.
public record PurchaseReportResponse(
		String title,
		String month,
		String previousMonth,
		List<Line> lines,
		BigDecimal total,
		BigDecimal previousTotal,
		BigDecimal change) {

	// One material bought this month or last. `change` is this month's total minus last month's, so a rise is positive.
	public record Line(
			Long materialId,
			String material,
			String unit,
			BigDecimal quantity,
			BigDecimal totalCost,
			BigDecimal previousTotalCost,
			BigDecimal change) {
	}

}
