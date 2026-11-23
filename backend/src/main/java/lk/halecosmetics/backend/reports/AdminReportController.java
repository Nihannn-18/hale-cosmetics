package lk.halecosmetics.backend.reports;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// The owner's reports. Everything under /api/v1/admin/** needs the OWNER role (see SecurityConfig). Thin on purpose: read the
// parameters, call ReportService. Read-only, and there are only purchase reports: no endpoint for usage, cost of goods, sales or
// profit exists here (rules R5 and R6). The sales figures are the overview's (OverviewController, /api/v1/admin/overview).
@RestController
@RequestMapping("/api/v1/admin/reports")
public class AdminReportController {

	private final ReportService reports;

	public AdminReportController(ReportService reports) {
		this.reports = reports;
	}

	@GetMapping("/purchases")
	PurchaseReportResponse purchases(@RequestParam(required = false) String month) {
		return reports.purchaseReport(month);
	}

	@GetMapping("/purchases/compare")
	PurchaseComparisonResponse compare(@RequestParam String from, @RequestParam String to) {
		return reports.comparePurchases(from, to);
	}

}
