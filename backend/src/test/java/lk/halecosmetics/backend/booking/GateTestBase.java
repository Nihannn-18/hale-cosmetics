package lk.halecosmetics.backend.booking;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.Map;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions.Session;

// Shared set-up for the consultation gate tests (rule R1): customers with accounts, consultation records of any outcome in
// any order, and the owner's session from the base class. Records are written straight into the database so a test can say
// exactly how old each one is, because the most recent one that has not been revoked is what decides.
abstract class GateTestBase extends AdminBookingTestBase {

	static final String TREATMENT = "/api/v1/appointments/treatment";
	static final String ELIGIBILITY = "/api/v1/me/eligibility";
	static final String CONSULTATIONS = "/api/v1/admin/consultations";
	static final String TREATMENT_GATE = "TREATMENT_REQUIRES_CONSULTATION";

	// A logged-in customer with an account and a customer record, and that record's id.
	protected record Account(Session session, long customerId, String email) {
	}

	protected Account anAccount() throws Exception {
		String email = uniqueEmail();
		Session session = loggedInCustomer("94771111111", email);
		long customerId = jdbc.queryForObject("SELECT id FROM customers WHERE email = ?", Long.class, email);
		return new Account(session, customerId, email);
	}

	// A consultation that took place for this customer, with the owner's outcome, made this many minutes ago.
	protected long record(long customerId, String outcome, int minutesAgo, boolean revoked) {
		Instant start = Instant.now().minus(60, ChronoUnit.DAYS);
		long appointment = insertAppointment(customerId, refNo(), "CONSULTATION", consultationServiceId(), "COMPLETED", start, start,
				start.plus(30, ChronoUnit.MINUTES), staffId());
		return jdbc.queryForObject("""
				INSERT INTO consultation_records (appointment_id, customer_id, outcome, notes, revoked, revoked_reason, created_at)
				VALUES (?, ?, ?, 'Owner only: private assessment', ?, ?, now() - (? * interval '1 minute')) RETURNING id""", Long.class,
				appointment, customerId, outcome, revoked, revoked ? "Revoked in a test" : null, minutesAgo);
	}

	protected long record(long customerId, String outcome, int minutesAgo) {
		return record(customerId, outcome, minutesAgo, false);
	}

	protected Account eligibleAccount() throws Exception {
		Account account = anAccount();
		record(account.customerId(), "SUITABLE", 10);
		return account;
	}

	protected static Map<String, Object> treatmentBody(long serviceId) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("serviceId", serviceId);
		body.put("requestedStart", inDays(8).toString());
		body.put("notes", "Hydrating, please");
		return body;
	}

	protected Map<String, Object> treatmentBody() {
		return treatmentBody(treatmentServiceId());
	}

	protected Reply requestTreatment(Session session, Map<String, Object> body) throws Exception {
		return http.post(TREATMENT, json.writeValueAsString(body), session.headers());
	}

	protected Reply eligibility(Session session) throws Exception {
		return asCustomer(session, ELIGIBILITY);
	}

	protected Reply recordOutcome(long appointmentId, String outcome, String notes) throws Exception {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("appointmentId", appointmentId);
		body.put("outcome", outcome);
		if (notes != null) {
			body.put("notes", notes);
		}
		return ownerPost(CONSULTATIONS, body);
	}

	protected Reply revoke(long recordId, String reason) throws Exception {
		return http.patch(CONSULTATIONS + "/" + recordId + "/revoke", json.writeValueAsString(Map.of("reason", reason)), owner.headers());
	}

	protected long appointmentsOf(long customerId) {
		return jdbc.queryForObject("SELECT count(*) FROM appointments WHERE customer_id = ?", Long.class, customerId);
	}

}
