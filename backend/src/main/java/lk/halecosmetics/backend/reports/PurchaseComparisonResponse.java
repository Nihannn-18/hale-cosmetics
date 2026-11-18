package lk.halecosmetics.backend.reports;

import java.math.BigDecimal;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

// The total spent on raw materials in each month of a range, oldest first, with the change from the month before. Purchases only
// (rules R5 and R6).
public record PurchaseComparisonResponse(String title, List<Month> months) {

	// `changePercent` has one decimal and is left out when the month before spent nothing (a percentage of nothing means nothing).
	public record Month(
			String month,
			BigDecimal total,
			BigDecimal changeFromPrevious,
			@JsonInclude(JsonInclude.Include.NON_NULL) BigDecimal changePercent) {
	}

}
