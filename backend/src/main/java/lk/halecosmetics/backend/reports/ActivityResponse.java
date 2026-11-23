package lk.halecosmetics.backend.reports;

import java.time.LocalDate;
import java.util.List;

// How busy the shop has been, week by week (Monday to Sunday in Colombo), oldest first and the current week last: the orders placed
// (not cancelled ones) and the appointments held (confirmed or completed, by the time they were confirmed for). Counts only.
public record ActivityResponse(List<Week> weeks) {

	public record Week(LocalDate weekStart, long orders, long appointments) {
	}

}
