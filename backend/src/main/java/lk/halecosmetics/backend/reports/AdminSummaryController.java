package lk.halecosmetics.backend.reports;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// The owner's dashboard counts (docs/02-api-design.md, section 14). Read-only. Everything under /api/v1/admin needs the OWNER role.
@RestController
@RequestMapping("/api/v1/admin/summary")
public class AdminSummaryController {

	private final SummaryService summary;

	public AdminSummaryController(SummaryService summary) {
		this.summary = summary;
	}

	@GetMapping
	SummaryResponse get() {
		return summary.summary();
	}

}
