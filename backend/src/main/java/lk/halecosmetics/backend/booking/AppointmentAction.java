package lk.halecosmetics.backend.booking;

// What the owner can do with an appointment. Rescheduling is an action and not a status: the owner picks a new time, the clash
// check runs again, and the appointment stays CONFIRMED. done() is the word for what happened, for a sentence such as "An
// appointment that is rejected cannot be confirmed."
public enum AppointmentAction {
	CONFIRM("confirmed"), REJECT("rejected"), RESCHEDULE("rescheduled"), CANCEL("cancelled"), COMPLETE("completed");

	private final String done;

	AppointmentAction(String done) {
		this.done = done;
	}

	public String done() {
		return done;
	}
}
