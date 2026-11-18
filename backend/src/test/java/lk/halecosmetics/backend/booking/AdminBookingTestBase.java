package lk.halecosmetics.backend.booking;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import org.junit.jupiter.api.BeforeEach;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;

// Shared set-up for the owner's booking tests: a logged-in owner, and appointments written straight into the database in
// any status (so a test needs no lifecycle to reach "Completed"). Each helper makes its own customer, and the clean-up in
// BookingTestBase removes them all.
abstract class AdminBookingTestBase extends BookingTestBase {

	static final String ADMIN = "/api/v1/admin/appointments";
	static final String CALENDAR = "/api/v1/admin/calendar";
	static final String INVALID = "INVALID_STATUS_TRANSITION";
	static final String CLASH = "APPOINTMENT_CLASH";

	// Every appointment a test makes is on its own day, so two tests (and two helpers) never clash by accident.
	private static final AtomicInteger NEXT_DAY = new AtomicInteger(30);

	protected Session owner;

	@BeforeEach
	void theOwnerIsLoggedIn() throws Exception {
		owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);
	}

	protected Reply ownerGet(String path) throws Exception {
		return http.get(path, owner.headers());
	}

	protected Reply ownerPost(String path, Object body) throws Exception {
		return http.post(path, json.writeValueAsString(body), owner.headers());
	}

	protected Reply act(long id, String action, Object body) throws Exception {
		return ownerPost(ADMIN + "/" + id + "/" + action, body);
	}

	protected Reply confirm(long id, Map<String, Object> body) throws Exception {
		return act(id, "confirm", body);
	}

	protected Reply reject(long id, String reason) throws Exception {
		return act(id, "reject", Map.of("reason", reason));
	}

	protected Reply cancel(long id, String reason) throws Exception {
		return act(id, "cancel", Map.of("reason", reason));
	}

	protected Reply reschedule(long id, Map<String, Object> body) throws Exception {
		return act(id, "reschedule", body);
	}

	protected Reply complete(long id) throws Exception {
		return act(id, "complete", Map.of());
	}

	// A start time on a day of its own, on the hour, well in the future.
	protected static Instant freshDay() {
		return Instant.now().plus(NEXT_DAY.incrementAndGet(), ChronoUnit.DAYS).truncatedTo(ChronoUnit.DAYS).plus(4, ChronoUnit.HOURS);
	}

	protected static Instant plus(Instant start, int minutes) {
		return start.plus(minutes, ChronoUnit.MINUTES);
	}

	protected static Map<String, Object> slot(Instant start, Instant end) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("start", start.toString());
		body.put("end", end.toString());
		return body;
	}

	protected static Map<String, Object> slot(Instant start, Instant end, long resourceId) {
		Map<String, Object> body = slot(start, end);
		body.put("resourceId", resourceId);
		return body;
	}

	private long customer() {
		return insertCustomer("94771234567", uniqueEmail());
	}

	// A consultation request asking for this time, for a new customer.
	protected long requestFor(Instant requestedStart) {
		return insertAppointment(customer(), refNo(), "CONSULTATION", consultationServiceId(), "REQUESTED", requestedStart, null, null, null);
	}

	protected long requested() {
		return requestFor(freshDay());
	}

	protected long treatmentRequestFor(Instant requestedStart) {
		return insertAppointment(customer(), refNo(), "TREATMENT", treatmentServiceId(), "REQUESTED", requestedStart, null, null, null);
	}

	// A confirmed appointment on the staff resource at this time.
	protected long confirmedAt(Instant start, Instant end) {
		return confirmedAt(start, end, staffId());
	}

	protected long confirmedAt(Instant start, Instant end, long resourceId) {
		return insertAppointment(customer(), refNo(), "CONSULTATION", consultationServiceId(), "CONFIRMED", start, start, end, resourceId);
	}

	protected long confirmed() {
		Instant start = freshDay();
		return confirmedAt(start, plus(start, 30));
	}

	// An appointment in any status, with what that status needs (a confirmed one has a time and a resource).
	protected long appointmentIn(String status) {
		Instant start = freshDay();
		return switch (status) {
			case "CONFIRMED", "COMPLETED" -> insertAppointment(customer(), refNo(), "CONSULTATION", consultationServiceId(), status, start,
					start, plus(start, 30), staffId());
			default -> insertAppointment(customer(), refNo(), "CONSULTATION", consultationServiceId(), status, start, null, null, null);
		};
	}

	protected Map<String, Object> row(long id) {
		return jdbc.queryForMap("SELECT * FROM appointments WHERE id = ?", id);
	}

	protected String statusOf(long id) {
		return jdbc.queryForObject("SELECT status FROM appointments WHERE id = ?", String.class, id);
	}

	protected String refOf(long id) {
		return jdbc.queryForObject("SELECT ref_no FROM appointments WHERE id = ?", String.class, id);
	}

	protected int durationOf(long serviceId) {
		return jdbc.queryForObject("SELECT duration_minutes FROM services WHERE id = ?", Integer.class, serviceId);
	}

}
