package lk.halecosmetics.backend.reports;

// Where the orders stand, by status: every order still open (placed, confirmed, ready, dispatched) and the ones finished (completed or
// cancelled) in the last `finishedDays` days. Counts only.
public record OrderStatusResponse(int finishedDays, long placed, long confirmed, long ready, long dispatched, long completed, long cancelled) {
}
