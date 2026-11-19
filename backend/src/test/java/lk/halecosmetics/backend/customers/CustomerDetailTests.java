package lk.halecosmetics.backend.customers;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// GET /admin/customers/{id} (A16): one customer with what the dashboard's customer screen shows: who they are, whether they may
// request a treatment and which consultation decided it, and their orders and bookings, newest first.
class CustomerDetailTests extends CustomerTestBase {

	@Test
	void hasTheCustomersDetails() throws Exception {
		long customer = person("Zz Test Detail Nethmi", "94771234567", "zz-test-detail@example.lk", "42/3 Test Avenue, Nugegoda");
		withAccount(customer);

		JsonNode detail = detail(customer);

		assertThat(detail.get("id").asLong()).isEqualTo(customer);
		assertThat(detail.get("fullName").asString()).isEqualTo("Zz Test Detail Nethmi");
		assertThat(detail.get("phone").asString()).isEqualTo("94771234567");
		assertThat(detail.get("email").asString()).isEqualTo("zz-test-detail@example.lk");
		assertThat(detail.get("address").asString()).isEqualTo("42/3 Test Avenue, Nugegoda");
		assertThat(detail.get("hasAccount").asBoolean()).isTrue();
		assertThat(detail.get("createdAt").asString()).endsWith("Z");
	}

	@Test
	void aGuestWithNoEmailOrAddressLeavesThemOut() throws Exception {
		long customer = person("Zz Test Detail Guest", "94771234567", null, null);

		JsonNode detail = detail(customer);

		assertThat(detail.get("hasAccount").asBoolean()).isFalse();
		assertThat(detail.has("email")).isFalse();
		assertThat(detail.has("address")).isFalse();
	}

	@Test
	void holdsNothingBeyondWhatTheScreenNeeds() throws Exception {
		long customer = person("Zz Test Detail Keys", "94771234567", "zz-test-keys@example.lk", "1 Test Road");
		withAccount(customer);
		order(customer, "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		appointment(customer, "REQUESTED", "TREATMENT", service("Zz Test Keys Peel", "1500.00", "TREATMENT"));

		JsonNode detail = detail(customer);

		assertThat(keys(detail)).containsExactlyInAnyOrder("id", "fullName", "phone", "email", "address", "hasAccount", "createdAt", "eligibility",
				"orderCount", "bookingCount", "orders", "appointments");
		assertThat(keys(detail.get("orders").get(0))).containsExactlyInAnyOrder("id", "orderNo", "status", "total", "createdAt");
		assertThat(keys(detail.get("appointments").get(0)))
				.containsExactlyInAnyOrder("id", "refNo", "type", "status", "serviceName", "requestedStart", "createdAt");
	}

	// --- eligibility ------------------------------------------------------------------------------------------------------------

	@Test
	void isTheSameAnswerTheEligibilityEndpointGivesWithTheRecordThatDecided() throws Exception {
		long customer = person("Zz Test Detail Eligible");
		record(customer, "FOLLOW_UP", false, 9, "Needs a patch test first");
		long newest = record(customer, "SUITABLE", false, 2, "Skin is ready");

		JsonNode eligibility = detail(customer).get("eligibility");
		JsonNode single = body(ownerGet(CUSTOMERS + "/" + customer + "/eligibility"));

		assertThat(eligibility.get("eligible").asBoolean()).isTrue();
		assertThat(eligibility.get("decidingRecord").get("id").asLong()).isEqualTo(newest);
		assertThat(eligibility.get("decidingRecord").get("notes").asString()).isEqualTo("Skin is ready");
		assertThat(eligibility).isEqualTo(single);
	}

	@Test
	void saysWhyACustomerWithNoConsultationIsNotEligible() throws Exception {
		long customer = person("Zz Test Detail NoConsult");

		JsonNode eligibility = detail(customer).get("eligibility");

		assertThat(eligibility.get("eligible").asBoolean()).isFalse();
		assertThat(eligibility.get("reason").asString()).isEqualTo("NO_CONSULTATION");
		assertThat(eligibility.has("decidingRecord")).isFalse();
	}

	// --- orders and bookings ----------------------------------------------------------------------------------------------------

	@Test
	void listsTheCustomersOrdersNewestFirstWithWhatTheScreenShows() throws Exception {
		long customer = person("Zz Test Orders Person");
		long older = order(customer, "COMPLETED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		long newer = order(customer, "PLACED", "450.00", item("Pimple Care Cream", "3000.00", 2));
		jdbc.update("UPDATE orders SET created_at = now() - interval '5 days' WHERE id = ?", older);

		JsonNode orders = detail(customer).get("orders");

		assertThat(orders).hasSize(2);
		assertThat(orders.get(0).get("id").asLong()).isEqualTo(newer);
		assertThat(orders.get(0).get("orderNo").asString()).startsWith("ORD-T");
		assertThat(orders.get(0).get("status").asString()).isEqualTo("PLACED");
		assertThat(orders.get(0).get("total").asString()).isEqualTo("6450.00");
		assertThat(orders.get(0).get("createdAt").asString()).endsWith("Z");
		assertThat(orders.get(1).get("id").asLong()).isEqualTo(older);
		assertThat(orders.get(1).get("total").asString()).isEqualTo("2000.00");
	}

	@Test
	void listsTheCustomersBookingsNewestFirstWithTheServiceName() throws Exception {
		long customer = person("Zz Test Bookings Person");
		long peel = service("Zz Test Bookings Peel", "4000.00", "TREATMENT");
		long older = appointment(customer, "COMPLETED", "CONSULTATION", null);
		long newer = appointment(customer, "REQUESTED", "TREATMENT", peel);
		jdbc.update("UPDATE appointments SET created_at = now() - interval '5 days' WHERE id = ?", older);

		JsonNode appointments = detail(customer).get("appointments");

		assertThat(appointments).hasSize(2);
		JsonNode first = appointments.get(0);
		assertThat(first.get("id").asLong()).isEqualTo(newer);
		assertThat(first.get("refNo").asString()).startsWith("BKG-T");
		assertThat(first.get("type").asString()).isEqualTo("TREATMENT");
		assertThat(first.get("status").asString()).isEqualTo("REQUESTED");
		assertThat(first.get("serviceName").asString()).isEqualTo("Zz Test Bookings Peel");
		assertThat(first.get("requestedStart").asString()).endsWith("Z");
		assertThat(first.has("confirmedStart")).as("not confirmed yet").isFalse();
		JsonNode second = appointments.get(1);
		assertThat(second.get("id").asLong()).isEqualTo(older);
		assertThat(second.get("status").asString()).isEqualTo("COMPLETED");
		assertThat(second.has("serviceName")).as("a consultation with no service").isFalse();
		assertThat(second.get("confirmedStart").asString()).endsWith("Z");
	}

	// Two rows made at the same moment still have an order: the one made later (the higher id) is the newer.
	@Test
	void rowsFromTheSameMomentAreNewestIdFirst() throws Exception {
		long customer = person("Zz Test Tie Person");
		long firstOrder = order(customer, "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		long secondOrder = order(customer, "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		long firstBooking = appointment(customer, "REQUESTED", "CONSULTATION", null);
		long secondBooking = appointment(customer, "REQUESTED", "CONSULTATION", null);
		jdbc.update("UPDATE orders SET created_at = TIMESTAMPTZ '2026-11-10 10:00:00+00' WHERE id IN (?, ?)", firstOrder, secondOrder);
		jdbc.update("UPDATE appointments SET created_at = TIMESTAMPTZ '2026-11-10 10:00:00+00' WHERE id IN (?, ?)", firstBooking, secondBooking);

		JsonNode detail = detail(customer);

		assertThat(ids(detail.get("orders"))).containsExactly(secondOrder, firstOrder);
		assertThat(ids(detail.get("appointments"))).containsExactly(secondBooking, firstBooking);
	}

	@Test
	void showsOnlyThisCustomersOrdersAndBookings() throws Exception {
		long mine = person("Zz Test Only Mine");
		long other = person("Zz Test Only Other");
		long myOrder = order(mine, "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		order(other, "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		long myBooking = appointment(mine, "REQUESTED", "CONSULTATION", null);
		appointment(other, "REQUESTED", "CONSULTATION", null);

		JsonNode detail = detail(mine);

		assertThat(ids(detail.get("orders"))).containsExactly(myOrder);
		assertThat(ids(detail.get("appointments"))).containsExactly(myBooking);
		assertThat(detail.get("orderCount").asInt()).isEqualTo(1);
		assertThat(detail.get("bookingCount").asInt()).isEqualTo(1);
	}

	@Test
	void aCustomerWithNothingHasEmptyListsAndZeroCounts() throws Exception {
		long customer = person("Zz Test Nothing Person");

		JsonNode detail = detail(customer);

		assertThat(detail.get("orders")).isEmpty();
		assertThat(detail.get("appointments")).isEmpty();
		assertThat(detail.get("orderCount").asInt()).isZero();
		assertThat(detail.get("bookingCount").asInt()).isZero();
	}

	@Test
	void everyStatusIsListedACancelledOrderToo() throws Exception {
		long customer = person("Zz Test Statuses Person");
		for (String status : List.of("PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED")) {
			order(customer, status, "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		}
		for (String status : List.of("REQUESTED", "CONFIRMED", "COMPLETED", "REJECTED", "CANCELLED")) {
			appointment(customer, status, "CONSULTATION", null);
		}

		JsonNode detail = detail(customer);

		assertThat(detail.get("orders")).hasSize(6);
		assertThat(detail.get("appointments")).hasSize(5);
	}

	// A customer who has ordered for years must not make the page huge: the newest fifty of each are listed, and the counts say
	// how many there are in all.
	@Test
	void listsTheNewestFiftyOfEachAndCountsAll() throws Exception {
		long customer = person("Zz Test Many Person");
		long oldest = 0;
		long newest = 0;
		for (int index = 0; index < 55; index++) {
			long id = order(customer, "COMPLETED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
			jdbc.update("UPDATE orders SET created_at = now() - make_interval(hours => ?) WHERE id = ?", 100 - index, id);
			if (index == 0) {
				oldest = id;
			}
			newest = id;
		}
		long oldestBooking = 0;
		for (int index = 0; index < 52; index++) {
			long id = appointment(customer, "REQUESTED", "CONSULTATION", null);
			jdbc.update("UPDATE appointments SET created_at = now() - make_interval(hours => ?) WHERE id = ?", 100 - index, id);
			if (index == 0) {
				oldestBooking = id;
			}
		}

		JsonNode detail = detail(customer);

		assertThat(detail.get("orders")).hasSize(50);
		assertThat(detail.get("orderCount").asInt()).isEqualTo(55);
		assertThat(ids(detail.get("orders"))).contains(newest).doesNotContain(oldest);
		assertThat(detail.get("appointments")).hasSize(50);
		assertThat(detail.get("bookingCount").asInt()).isEqualTo(52);
		assertThat(ids(detail.get("appointments"))).doesNotContain(oldestBooking);
	}

	// --- the request ------------------------------------------------------------------------------------------------------------

	@Test
	void anUnknownCustomerIs404() throws Exception {
		Reply reply = ownerGet(CUSTOMERS + "/999999999");

		assertThat(reply.status()).isEqualTo(404);
		assertThat(body(reply).get("code").asString()).isEqualTo("NOT_FOUND");
	}

	@Test
	void anIdThatIsNotANumberIs400() throws Exception {
		assertThat(ownerGet(CUSTOMERS + "/abc").status()).isEqualTo(400);
	}

	@Test
	void anIdOfAnotherKindOfRecordIsNotACustomer() throws Exception {
		long customer = person("Zz Test Kind Person");
		long order = order(customer, "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		long beyond = jdbc.queryForObject("SELECT max(id) + 1000 FROM customers", Long.class);

		assertThat(order).isNotEqualTo(0);
		assertThat(ownerGet(CUSTOMERS + "/" + beyond).status()).isEqualTo(404);
	}

	private static List<Long> ids(JsonNode rows) {
		List<Long> ids = new java.util.ArrayList<>();
		rows.forEach(row -> ids.add(row.get("id").asLong()));
		return ids;
	}

}
