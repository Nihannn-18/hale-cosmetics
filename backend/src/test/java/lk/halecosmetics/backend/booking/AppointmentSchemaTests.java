package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

// The booking tables protect themselves: even code that forgot a rule cannot save an appointment in a state the lifecycle
// does not have, a confirmed appointment with no time or resource, or (rule R3) two confirmed appointments on the same
// resource at the same time. These tests talk to the database directly, so they hold whatever the service does.
class AppointmentSchemaTests extends BookingTestBase {

	private static final Instant TEN = Instant.parse("2027-03-10T10:00:00Z");

	private static Instant at(int hours, int minutes) {
		return TEN.plus(hours, ChronoUnit.HOURS).plus(minutes, ChronoUnit.MINUTES);
	}

	private long customerId() {
		return insertCustomer("94771234567", uniqueEmail());
	}

	private long confirmed(long customer, long resource, Instant start, Instant end) {
		return insertAppointment(customer, refNo(), "CONSULTATION", consultationServiceId(), "CONFIRMED", start, start, end, resource);
	}

	// --- what is seeded ------------------------------------------------------------------------------------------

	@Test
	void oneStaffResourceAndOneRoomAreSeeded() {
		List<String> seeded = jdbc.queryForList("""
				SELECT type || ':' || name FROM resources WHERE name NOT LIKE 'Zz Test%' ORDER BY type""", String.class);

		assertThat(seeded).containsExactly("ROOM:Treatment room", "STAFF:Owner / therapist");
		assertThat(jdbc.queryForObject("SELECT count(*) FROM resources WHERE NOT active", Long.class)).isZero();
	}

	@Test
	void referenceNumbersComeFromTheirOwnSequenceAndCountUp() {
		long first = jdbc.queryForObject("SELECT nextval('appointment_ref_seq')", Long.class);
		long second = jdbc.queryForObject("SELECT nextval('appointment_ref_seq')", Long.class);

		assertThat(second).isEqualTo(first + 1);
	}

	// --- one appointment -----------------------------------------------------------------------------------------

	@Test
	void aRequestIsSavedWithNoConfirmedTimeAndNoResource() {
		long id = insertRequest(customerId(), refNo());

		assertThat(id).isPositive();
	}

	@Test
	void aReferenceNumberCanOnlyBeUsedOnce() {
		long customer = customerId();
		String ref = refNo();
		insertRequest(customer, ref);

		assertThatThrownBy(() -> insertRequest(customer, ref)).isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void aStatusOutsideTheLifecycleIsRefused() {
		long customer = customerId();

		assertThatThrownBy(() -> insertAppointment(customer, refNo(), "CONSULTATION", null, "RESCHEDULED", TEN, null, null, null))
				.isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("ck_appt_status");
	}

	@Test
	void aTypeOutsideConsultationAndTreatmentIsRefused() {
		long customer = customerId();

		assertThatThrownBy(() -> insertAppointment(customer, refNo(), "FACIAL", null, "REQUESTED", TEN, null, null, null))
				.isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("ck_appt_type");
	}

	@Test
	void aTreatmentMustNameItsService() {
		long customer = customerId();

		assertThatThrownBy(() -> insertAppointment(customer, refNo(), "TREATMENT", null, "REQUESTED", TEN, null, null, null))
				.isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("ck_appt_treatment_service");
		assertThat(insertAppointment(customer, refNo(), "TREATMENT", treatmentServiceId(), "REQUESTED", TEN, null, null, null))
				.isPositive();
	}

	@Test
	void aConsultationMayHaveNoService() {
		assertThat(insertAppointment(customerId(), refNo(), "CONSULTATION", null, "REQUESTED", TEN, null, null, null)).isPositive();
	}

	@Test
	void aConfirmedOrCompletedAppointmentNeedsItsTimeAndItsResource() {
		long customer = customerId();
		long staff = staffId();
		Instant start = at(0, 0);
		Instant end = at(1, 0);

		for (String status : List.of("CONFIRMED", "COMPLETED")) {
			assertThatThrownBy(() -> insertAppointment(customer, refNo(), "CONSULTATION", null, status, TEN, null, null, null))
					.as(status + " with nothing").isInstanceOf(DataIntegrityViolationException.class)
					.hasMessageContaining("ck_appt_confirmed_fields");
			assertThatThrownBy(() -> insertAppointment(customer, refNo(), "CONSULTATION", null, status, TEN, start, end, null))
					.as(status + " with no resource").isInstanceOf(DataIntegrityViolationException.class)
					.hasMessageContaining("ck_appt_confirmed_fields");
			assertThatThrownBy(() -> insertAppointment(customer, refNo(), "CONSULTATION", null, status, TEN, start, null, staff))
					.as(status + " with no end").isInstanceOf(DataIntegrityViolationException.class)
					.hasMessageContaining("ck_appt_confirmed_fields");
		}
		assertThat(insertAppointment(customer, refNo(), "CONSULTATION", null, "CONFIRMED", TEN, start, end, staff)).isPositive();
		assertThat(insertAppointment(customer, refNo(), "CONSULTATION", null, "COMPLETED", TEN, start.minus(30, ChronoUnit.DAYS),
				end.minus(30, ChronoUnit.DAYS), staff)).isPositive();
	}

	@Test
	void aRejectedOrCancelledRequestNeedsNoTime() {
		long customer = customerId();

		assertThat(insertAppointment(customer, refNo(), "CONSULTATION", null, "REJECTED", TEN, null, null, null)).isPositive();
		assertThat(insertAppointment(customer, refNo(), "CONSULTATION", null, "CANCELLED", TEN, null, null, null)).isPositive();
	}

	@Test
	void aConfirmedAppointmentMustEndAfterItStarts() {
		long customer = customerId();
		long staff = staffId();

		assertThatThrownBy(() -> confirmed(customer, staff, at(1, 0), at(1, 0))).isInstanceOf(DataIntegrityViolationException.class)
				.hasMessageContaining("ck_appt_time_order");
		assertThatThrownBy(() -> confirmed(customer, staff, at(1, 0), at(0, 30))).isInstanceOf(DataIntegrityViolationException.class)
				.hasMessageContaining("ck_appt_time_order");
	}

	@Test
	void aResourceMustExist() {
		long customer = customerId();

		assertThatThrownBy(() -> confirmed(customer, 999_999_999L, at(0, 0), at(1, 0))).isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void aResourceIsStaffOrARoom() {
		assertThatThrownBy(() -> insertResource("Zz Test Garage", "GARAGE")).isInstanceOf(DataIntegrityViolationException.class);
		assertThat(insertResource("Zz Test Staff", "STAFF")).isPositive();
		assertThat(insertResource("Zz Test Room", "ROOM")).isPositive();
	}

	// --- rule R3: no double booking, at the database ---------------------------------------------------------------

	@Test
	void twoConfirmedAppointmentsCannotOverlapOnOneResource() {
		long staff = staffId();
		confirmed(customerId(), staff, at(0, 0), at(1, 0));

		assertThatThrownBy(() -> confirmed(customerId(), staff, at(0, 30), at(1, 30))).isInstanceOf(DataIntegrityViolationException.class)
				.hasMessageContaining("ex_appt_no_overlap");
		assertThatThrownBy(() -> confirmed(customerId(), staff, at(0, 0), at(1, 0))).isInstanceOf(DataIntegrityViolationException.class)
				.hasMessageContaining("ex_appt_no_overlap");
		assertThatThrownBy(() -> confirmed(customerId(), staff, at(0, 15), at(0, 45))).isInstanceOf(DataIntegrityViolationException.class)
				.hasMessageContaining("ex_appt_no_overlap");
		assertThatThrownBy(() -> confirmed(customerId(), staff, at(-1, 0), at(2, 0))).isInstanceOf(DataIntegrityViolationException.class)
				.hasMessageContaining("ex_appt_no_overlap");
	}

	@Test
	void appointmentsThatTouchButDoNotOverlapAreFine() {
		long staff = staffId();
		confirmed(customerId(), staff, at(0, 0), at(1, 0));

		assertThat(confirmed(customerId(), staff, at(1, 0), at(2, 0))).isPositive();
		assertThat(confirmed(customerId(), staff, at(-1, 0), at(0, 0))).isPositive();
	}

	@Test
	void theSameTimeOnAnotherResourceIsFine() {
		long room = insertResource("Zz Test Room", "ROOM");
		confirmed(customerId(), staffId(), at(0, 0), at(1, 0));

		assertThat(confirmed(customerId(), room, at(0, 0), at(1, 0))).isPositive();
	}

	@Test
	void onlyConfirmedAppointmentsHoldTheirTime() {
		long staff = staffId();
		long customer = customerId();
		confirmed(customer, staff, at(0, 0), at(1, 0));

		// A request, a rejected request and a cancelled one are not on the diary, so they never clash with anything.
		assertThat(insertAppointment(customer, refNo(), "CONSULTATION", null, "REQUESTED", at(0, 0), null, null, null)).isPositive();
		assertThat(insertAppointment(customer, refNo(), "CONSULTATION", null, "REJECTED", at(0, 0), null, null, null)).isPositive();
		assertThat(insertAppointment(customer, refNo(), "CONSULTATION", null, "CANCELLED", at(0, 0), null, null, null)).isPositive();
	}

	@Test
	void aCancelledAppointmentGivesItsTimeBack() {
		long staff = staffId();
		long first = confirmed(customerId(), staff, at(0, 0), at(1, 0));

		jdbc.update("UPDATE appointments SET status = 'CANCELLED', confirmed_start = NULL, confirmed_end = NULL, resource_id = NULL WHERE id = ?", first);

		assertThat(confirmed(customerId(), staff, at(0, 0), at(1, 0))).isPositive();
	}

	@Test
	void aCompletedAppointmentNoLongerBlocksItsResource() {
		long staff = staffId();
		long first = confirmed(customerId(), staff, at(0, 0), at(1, 0));

		jdbc.update("UPDATE appointments SET status = 'COMPLETED' WHERE id = ?", first);

		assertThat(confirmed(customerId(), staff, at(0, 0), at(1, 0))).isPositive();
	}

	// --- consultation records ---------------------------------------------------------------------------------------

	@Test
	void aConsultationRecordHoldsOneOutcomeForOneAppointment() {
		long customer = customerId();
		long appointment = insertRequest(customer, refNo());

		long record = jdbc.queryForObject("""
				INSERT INTO consultation_records (appointment_id, customer_id, outcome, notes)
				VALUES (?, ?, 'SUITABLE', 'No contraindications.') RETURNING id""", Long.class, appointment, customer);

		assertThat(record).isPositive();
		assertThat(jdbc.queryForObject("SELECT revoked FROM consultation_records WHERE id = ?", Boolean.class, record)).isFalse();
		assertThatThrownBy(() -> jdbc.update("""
				INSERT INTO consultation_records (appointment_id, customer_id, outcome) VALUES (?, ?, 'FOLLOW_UP')""",
				appointment, customer)).isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void anOutcomeOutsideTheThreeIsRefused() {
		long customer = customerId();
		long appointment = insertRequest(customer, refNo());

		assertThatThrownBy(() -> jdbc.update("""
				INSERT INTO consultation_records (appointment_id, customer_id, outcome) VALUES (?, ?, 'MAYBE')""",
				appointment, customer)).isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("ck_consult_outcome");
		for (String outcome : List.of("SUITABLE", "NOT_SUITABLE", "FOLLOW_UP")) {
			long other = insertRequest(customer, refNo());
			assertThat(jdbc.update("INSERT INTO consultation_records (appointment_id, customer_id, outcome) VALUES (?, ?, ?)",
					other, customer, outcome)).isEqualTo(1);
		}
	}

}
