package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import jakarta.persistence.EntityManagerFactory;
import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// GET /api/v1/me/appointments: a logged-in customer's own appointment history. Only their own customer record's
// appointments, never anyone else's, and never the guest requests of people without an account.
class MyAppointmentsTests extends BookingTestBase {

	private static final String LIST = "/api/v1/me/appointments";

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private static List<String> refNos(JsonNode page) {
		List<String> numbers = new ArrayList<>();
		page.get("items").forEach(item -> numbers.add(item.get("refNo").asString()));
		return numbers;
	}

	private long customerOf(String email) {
		return jdbc.queryForObject("SELECT id FROM customers WHERE email = ?", Long.class, email);
	}

	// A request made as the logged-in customer, then moved a minute apart so the order is certain.
	private String requestFor(Session session, int minutesAgo) throws Exception {
		String refNo = refNoOf(requestAs(session, consultationBody(uniqueEmail())));
		jdbc.update("UPDATE appointments SET created_at = now() - (? * interval '1 minute') WHERE ref_no = ?", minutesAgo, refNo);
		return refNo;
	}

	// --- who may ask -------------------------------------------------------------------------------------------------

	@Test
	void withoutALoginTheAnswerIs401() throws Exception {
		assertThat(http.get(LIST).status()).isEqualTo(401);
	}

	@Test
	void anOwnerIsRefusedWith403() throws Exception {
		Session owner = TestSessions.loginAs(Role.OWNER, users, encoder, http, json);

		assertThat(asCustomer(owner, LIST).status()).isEqualTo(403);
	}

	@Test
	void anAccountThatWasSwitchedOffIsTreatedAsLoggedOut() throws Exception {
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		long userId = body(http.get("/api/v1/auth/me", mine.headers())).get("userId").asLong();
		jdbc.update("UPDATE users SET enabled = false WHERE id = ?", userId);

		assertThat(asCustomer(mine, LIST).status()).isEqualTo(401);
	}

	// --- the history -------------------------------------------------------------------------------------------------

	@Test
	void theHistoryHasOnlyMyAppointmentsNewestFirstAsShortSummaries() throws Exception {
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		Session someoneElse = loggedInCustomer("94772222222", uniqueEmail());
		String oldest = requestFor(mine, 30);
		String middle = requestFor(mine, 20);
		String newest = requestFor(mine, 10);
		String theirs = requestFor(someoneElse, 5);
		String aGuests = refNoOf(request(consultationBody(uniqueEmail())));

		Reply reply = asCustomer(mine, LIST);

		assertThat(reply.status()).isEqualTo(200);
		JsonNode page = body(reply);
		assertThat(refNos(page)).containsExactly(newest, middle, oldest).doesNotContain(theirs, aGuests);
		assertThat(page.get("page").asInt()).isZero();
		assertThat(page.get("size").asInt()).isEqualTo(20);
		assertThat(page.get("totalItems").asInt()).isEqualTo(3);
		assertThat(page.get("totalPages").asInt()).isEqualTo(1);
		JsonNode summary = page.get("items").get(0);
		assertThat(summary.get("type").asString()).isEqualTo("CONSULTATION");
		assertThat(summary.get("status").asString()).isEqualTo("REQUESTED");
		assertThat(summary.get("serviceName").asString()).isEqualTo("Consultation");
		assertThat(Instant.parse(summary.get("requestedStart").asString())).isAfter(Instant.now());
		assertThat(Instant.parse(summary.get("createdAt").asString())).isBefore(Instant.now().plusSeconds(60));
		List<String> keys = new ArrayList<>();
		summary.propertyNames().forEach(keys::add);
		assertThat(keys).containsExactlyInAnyOrder("refNo", "type", "status", "serviceName", "requestedStart", "createdAt");
	}

	@Test
	void aConfirmedAppointmentShowsItsTimeAndATreatmentItsService() throws Exception {
		String email = uniqueEmail();
		Session mine = loggedInCustomer("94771111111", email);
		Instant start = Instant.parse("2027-03-10T04:30:00Z");
		String refNo = refNo();
		insertAppointment(customerOf(email), refNo, "TREATMENT", treatmentServiceId(), "CONFIRMED", start.minus(2, ChronoUnit.DAYS), start,
				start.plus(1, ChronoUnit.HOURS), staffId());

		JsonNode summary = body(asCustomer(mine, LIST)).get("items").get(0);

		assertThat(summary.get("refNo").asString()).isEqualTo(refNo);
		assertThat(summary.get("type").asString()).isEqualTo("TREATMENT");
		assertThat(summary.get("status").asString()).isEqualTo("CONFIRMED");
		assertThat(summary.get("confirmedStart").asString()).isEqualTo("2027-03-10T04:30:00Z");
		assertThat(summary.get("serviceName").asString()).isNotBlank();
	}

	@Test
	void theHistoryIsPaged() throws Exception {
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		String first = requestFor(mine, 30);
		String second = requestFor(mine, 20);
		String third = requestFor(mine, 10);

		JsonNode firstPage = body(asCustomer(mine, LIST + "?page=0&size=2"));
		JsonNode secondPage = body(asCustomer(mine, LIST + "?page=1&size=2"));

		assertThat(refNos(firstPage)).containsExactly(third, second);
		assertThat(firstPage.get("totalItems").asInt()).isEqualTo(3);
		assertThat(firstPage.get("totalPages").asInt()).isEqualTo(2);
		assertThat(refNos(secondPage)).containsExactly(first);
	}

	@Test
	void aCustomerWithNoAppointmentsGetsAnEmptyPage() throws Exception {
		Session mine = loggedInCustomer("94771111111", uniqueEmail());

		Reply reply = asCustomer(mine, LIST);

		assertThat(reply.status()).isEqualTo(200);
		assertThat(body(reply).get("items")).isEmpty();
		assertThat(body(reply).get("totalItems").asInt()).isZero();
	}

	@Test
	void aBadPageOrSizeIsRefused() throws Exception {
		Session mine = loggedInCustomer("94771111111", uniqueEmail());

		for (String query : List.of("?size=0", "?size=101", "?page=-1", "?size=abc")) {
			Reply reply = asCustomer(mine, LIST + query);
			assertThat(reply.status()).as(query).isEqualTo(400);
			assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
		}
		assertThat(asCustomer(mine, LIST + "?size=100").status()).isEqualTo(200);
	}

	// --- no query per appointment ----------------------------------------------------------------------------------

	@Test
	void theHistoryRunsTheSameNumberOfQueriesHoweverLongItIs() throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		Session mine = loggedInCustomer("94771111111", uniqueEmail());
		requestFor(mine, 50);

		statistics.clear();
		Reply one = asCustomer(mine, LIST);
		long listOfOne = statistics.getPrepareStatementCount();
		for (int i = 0; i < 4; i++) {
			requestFor(mine, 40 - i);
		}
		statistics.clear();
		Reply five = asCustomer(mine, LIST);
		long listOfFive = statistics.getPrepareStatementCount();

		// Guard against passing for nothing: both requests worked and really did talk to the database.
		assertThat(one.status()).isEqualTo(200);
		assertThat(body(five).get("items")).hasSize(5);
		body(five).get("items").forEach(item -> assertThat(item.get("serviceName").asString()).isEqualTo("Consultation"));
		assertThat(listOfOne).isPositive();
		// Three: the account (is it still switched on?), the customer record, and the page with each one's service.
		assertThat(listOfFive).isEqualTo(listOfOne).isLessThanOrEqualTo(3);
	}

}
