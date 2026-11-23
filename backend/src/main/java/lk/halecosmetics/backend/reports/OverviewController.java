package lk.halecosmetics.backend.reports;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

// What the owner's overview reads, beyond the summary's counts: what needs her now, what has been sold, what sold best, how busy the
// shop has been and where the orders stand. Everything under /api/v1/admin/** needs the OWNER role (see SecurityConfig). Thin on
// purpose: read the parameters, call OverviewService. Read-only, and every figure is a count or a total of what is stored: no profit,
// cost of goods or usage figure exists (rules R5, R6).
@RestController
@RequestMapping("/api/v1/admin/overview")
public class OverviewController {

	private final OverviewService overview;

	public OverviewController(OverviewService overview) {
		this.overview = overview;
	}

	@GetMapping("/attention")
	AttentionResponse attention() {
		return overview.attention();
	}

	@GetMapping("/sales")
	SalesResponse sales(@RequestParam(required = false) Integer year) {
		return overview.sales(year);
	}

	@GetMapping("/best-sellers")
	BestSellersResponse bestSellers(@RequestParam(required = false) String month, @RequestParam(required = false) Integer size) {
		return overview.bestSellers(month, size);
	}

	@GetMapping("/activity")
	ActivityResponse activity(@RequestParam(required = false) Integer weeks) {
		return overview.activity(weeks);
	}

	@GetMapping("/order-status")
	OrderStatusResponse orderStatus() {
		return overview.orderStatus();
	}

}
