package lk.halecosmetics.backend.booking;

import java.util.List;
import java.util.Locale;

// Where an appointment is in its life. Every one starts REQUESTED (rule R2): only the owner's Confirm makes it CONFIRMED.
//
// actions() is the ONE place the lifecycle lives. The owner's buttons and the 409 for an action that is not allowed both come
// from it, so they can never disagree. A switch over an enum lists every status; the compiler refuses to build if a new
// status is added and not decided here.
public enum AppointmentStatus {
	REQUESTED, CONFIRMED, COMPLETED, REJECTED, CANCELLED;

	// What the owner may do next, in the order the buttons are shown. A finished appointment (completed, rejected or
	// cancelled) may not be changed.
	public List<AppointmentAction> actions() {
		return switch (this) {
			case REQUESTED -> List.of(AppointmentAction.CONFIRM, AppointmentAction.REJECT, AppointmentAction.CANCEL);
			case CONFIRMED -> List.of(AppointmentAction.RESCHEDULE, AppointmentAction.COMPLETE, AppointmentAction.CANCEL);
			case COMPLETED, REJECTED, CANCELLED -> List.of();
		};
	}

	public boolean allows(AppointmentAction action) {
		return actions().contains(action);
	}

	// A consultation's outcome can be recorded once it could have happened: it is confirmed (recording the outcome completes
	// it) or already completed. Never for a request, a rejection or a cancellation.
	public boolean allowsOutcome() {
		return this == CONFIRMED || this == COMPLETED;
	}

	// The word as it sits in a sentence: requested, confirmed, completed, rejected, cancelled.
	public String label() {
		return name().toLowerCase(Locale.ROOT);
	}
}
