package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

// What the owner may do with an appointment in each status. This list is the one place the lifecycle lives: the owner's
// buttons and the 409 for an illegal move both come from it. Rescheduling is an action, not a status: a confirmed
// appointment that is moved to a new time stays CONFIRMED.
class AppointmentStatusTests {

	@Test
	void aRequestMayBeConfirmedRejectedOrCancelled() {
		assertThat(AppointmentStatus.REQUESTED.actions()).containsExactly(AppointmentAction.CONFIRM, AppointmentAction.REJECT,
				AppointmentAction.CANCEL);
	}

	@Test
	void aConfirmedAppointmentMayBeRescheduledCompletedOrCancelled() {
		assertThat(AppointmentStatus.CONFIRMED.actions()).containsExactly(AppointmentAction.RESCHEDULE, AppointmentAction.COMPLETE,
				AppointmentAction.CANCEL);
	}

	@Test
	void aFinishedAppointmentMayNotBeChanged() {
		for (AppointmentStatus status : List.of(AppointmentStatus.COMPLETED, AppointmentStatus.REJECTED, AppointmentStatus.CANCELLED)) {
			assertThat(status.actions()).as(status.name()).isEmpty();
		}
	}

	@Test
	void allowsIsTheSameQuestionAsActions() {
		for (AppointmentStatus status : AppointmentStatus.values()) {
			for (AppointmentAction action : AppointmentAction.values()) {
				assertThat(status.allows(action)).as(status + " " + action).isEqualTo(status.actions().contains(action));
			}
		}
	}

	@Test
	void everyActionHasAWordForWhatHappened() {
		assertThat(AppointmentAction.CONFIRM.done()).isEqualTo("confirmed");
		assertThat(AppointmentAction.REJECT.done()).isEqualTo("rejected");
		assertThat(AppointmentAction.RESCHEDULE.done()).isEqualTo("rescheduled");
		assertThat(AppointmentAction.CANCEL.done()).isEqualTo("cancelled");
		assertThat(AppointmentAction.COMPLETE.done()).isEqualTo("completed");
	}

	@Test
	void anOutcomeCanBeRecordedOnlyOnceTheAppointmentCouldHaveHappened() {
		assertThat(AppointmentStatus.CONFIRMED.allowsOutcome()).isTrue();
		assertThat(AppointmentStatus.COMPLETED.allowsOutcome()).isTrue();
		assertThat(AppointmentStatus.REQUESTED.allowsOutcome()).isFalse();
		assertThat(AppointmentStatus.REJECTED.allowsOutcome()).isFalse();
		assertThat(AppointmentStatus.CANCELLED.allowsOutcome()).isFalse();
	}

	@Test
	void theStatusWordIsInLowerCaseForASentence() {
		assertThat(AppointmentStatus.REQUESTED.label()).isEqualTo("requested");
		assertThat(AppointmentStatus.CANCELLED.label()).isEqualTo("cancelled");
	}

}
