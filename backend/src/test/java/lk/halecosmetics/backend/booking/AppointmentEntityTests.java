package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.auth.Customer;

// The appointment refuses an action its status does not allow, whoever asks: the service checks first and says so politely,
// and this is the last line of defence behind it, so no code path can break the lifecycle. No database is needed.
class AppointmentEntityTests {

	private static final Instant START = Instant.now().plus(10, ChronoUnit.DAYS);
	private static final Instant END = START.plus(30, ChronoUnit.MINUTES);

	private static Appointment aRequest() {
		return Appointment.request("BKG-000001", Customer.guest("Test", "94771234567", "a@example.test"), AppointmentType.CONSULTATION, null,
				START, "notes");
	}

	private static Appointment confirmed() {
		Appointment appointment = aRequest();
		appointment.confirm(START, END, null);
		return appointment;
	}

	@Test
	void aNewAppointmentIsARequestWithNoConfirmedTimeAndNoResource() {
		Appointment appointment = aRequest();

		assertThat(appointment.getStatus()).isEqualTo(AppointmentStatus.REQUESTED);
		assertThat(appointment.getConfirmedStart()).isNull();
		assertThat(appointment.getConfirmedEnd()).isNull();
		assertThat(appointment.getResource()).isNull();
		assertThat(appointment.getDecisionReason()).isNull();
	}

	@Test
	void confirmingBooksTheTimeAndTheAppointmentIsConfirmed() {
		Appointment appointment = confirmed();

		assertThat(appointment.getStatus()).isEqualTo(AppointmentStatus.CONFIRMED);
		assertThat(appointment.getConfirmedStart()).isEqualTo(START);
		assertThat(appointment.getConfirmedEnd()).isEqualTo(END);
	}

	@Test
	void reschedulingMovesTheTimeAndKeepsTheStatus() {
		Appointment appointment = confirmed();

		appointment.reschedule(START.plus(1, ChronoUnit.DAYS), END.plus(1, ChronoUnit.DAYS), null);

		assertThat(appointment.getStatus()).isEqualTo(AppointmentStatus.CONFIRMED);
		assertThat(appointment.getConfirmedStart()).isEqualTo(START.plus(1, ChronoUnit.DAYS));
		assertThat(appointment.getConfirmedEnd()).isEqualTo(END.plus(1, ChronoUnit.DAYS));
	}

	@Test
	void rejectingKeepsTheReason() {
		Appointment appointment = aRequest();

		appointment.reject("Away that week");

		assertThat(appointment.getStatus()).isEqualTo(AppointmentStatus.REJECTED);
		assertThat(appointment.getDecisionReason()).isEqualTo("Away that week");
	}

	@Test
	void cancellingKeepsTheReasonAndGivesTheTimeBack() {
		Appointment appointment = confirmed();

		appointment.cancel("Customer asked");

		assertThat(appointment.getStatus()).isEqualTo(AppointmentStatus.CANCELLED);
		assertThat(appointment.getDecisionReason()).isEqualTo("Customer asked");
		assertThat(appointment.getConfirmedStart()).isNull();
		assertThat(appointment.getConfirmedEnd()).isNull();
		assertThat(appointment.getResource()).isNull();
	}

	@Test
	void completingFinishesAConfirmedAppointment() {
		Appointment appointment = confirmed();

		appointment.complete();

		assertThat(appointment.getStatus()).isEqualTo(AppointmentStatus.COMPLETED);
	}

	@Test
	void everyActionThatTheStatusDoesNotAllowIsRefusedAndChangesNothing() {
		for (AppointmentStatus status : AppointmentStatus.values()) {
			for (AppointmentAction action : AppointmentAction.values()) {
				if (status.allows(action)) {
					continue;
				}
				Appointment appointment = inStatus(status);

				assertThatThrownBy(() -> perform(appointment, action)).as(status + " " + action).isInstanceOf(IllegalStateException.class)
						.hasMessage("An appointment that is " + status.label() + " cannot be " + action.done() + ".");
				assertThat(appointment.getStatus()).as(status + " " + action).isEqualTo(status);
			}
		}
	}

	private static Appointment inStatus(AppointmentStatus status) {
		return switch (status) {
			case REQUESTED -> aRequest();
			case CONFIRMED -> confirmed();
			case COMPLETED -> {
				Appointment appointment = confirmed();
				appointment.complete();
				yield appointment;
			}
			case REJECTED -> {
				Appointment appointment = aRequest();
				appointment.reject("no");
				yield appointment;
			}
			case CANCELLED -> {
				Appointment appointment = aRequest();
				appointment.cancel("no");
				yield appointment;
			}
		};
	}

	private static void perform(Appointment appointment, AppointmentAction action) {
		switch (action) {
			case CONFIRM -> appointment.confirm(START, END, null);
			case REJECT -> appointment.reject("no");
			case RESCHEDULE -> appointment.reschedule(START, END, null);
			case CANCEL -> appointment.cancel("no");
			case COMPLETE -> appointment.complete();
		}
	}

}
