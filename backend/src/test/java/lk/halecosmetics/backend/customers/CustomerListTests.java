package lk.halecosmetics.backend.customers;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// GET /admin/customers?q=&page=&size= (A16): the directory the dashboard's Customers screen reads. A row is what the design's
// columns need (name, phone, how many orders, how many bookings, and whether a treatment may be requested) and nothing more.
class CustomerListTests extends CustomerTestBase {

	// --- a row ----------------------------------------------------------------------------------------------------------------

	@Test
	void aRowHasTheCustomersDetailsTheCountsAndTheEligibility() throws Exception {
		long nethmi = person("Zz Test Row Nethmi", "94771234567", "zz-test-row-nethmi@example.lk");
		withAccount(nethmi);
		order(nethmi, "COMPLETED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		order(nethmi, "CANCELLED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		appointment(nethmi, "REQUESTED", "CONSULTATION", null);
		appointment(nethmi, "COMPLETED", "TREATMENT", service("Zz Test Row Peel", "4000.00", "TREATMENT"));

		JsonNode row = rowOf(search("Zz Test Row Nethmi"), nethmi);

		assertThat(row.get("fullName").asString()).isEqualTo("Zz Test Row Nethmi");
		assertThat(row.get("phone").asString()).isEqualTo("94771234567");
		assertThat(row.get("email").asString()).isEqualTo("zz-test-row-nethmi@example.lk");
		assertThat(row.get("hasAccount").asBoolean()).isTrue();
		assertThat(row.get("orderCount").asInt()).isEqualTo(2);
		assertThat(row.get("bookingCount").asInt()).isEqualTo(2);
		assertThat(row.get("eligibility").get("eligible").asBoolean()).isFalse();
		assertThat(row.get("eligibility").get("reason").asString()).isEqualTo("NO_CONSULTATION");
	}

	@Test
	void aGuestHasNoAccountAndAnEmptyEmailIsLeftOut() throws Exception {
		long guest = person("Zz Test Row Guest", "94771234567", null);

		JsonNode row = rowOf(search("Zz Test Row Guest"), guest);

		assertThat(row.get("hasAccount").asBoolean()).isFalse();
		assertThat(row.has("email")).isFalse();
		assertThat(row.get("orderCount").asInt()).isZero();
		assertThat(row.get("bookingCount").asInt()).isZero();
	}

	@Test
	void aRowHoldsNothingElse() throws Exception {
		long customer = person("Zz Test Row Keys");
		withAccount(customer);

		JsonNode row = rowOf(search("Zz Test Row Keys"), customer);

		assertThat(keys(row)).containsExactlyInAnyOrder("id", "fullName", "phone", "email", "hasAccount", "orderCount", "bookingCount", "eligibility");
		assertThat(keys(row.get("eligibility"))).containsExactlyInAnyOrder("eligible", "reason");
	}

	@Test
	void anEligibleCustomerHasNoReason() throws Exception {
		long customer = person("Zz Test Row Eligible");
		record(customer, "SUITABLE", 3);

		JsonNode eligibility = rowOf(search("Zz Test Row Eligible"), customer).get("eligibility");

		assertThat(eligibility.get("eligible").asBoolean()).isTrue();
		assertThat(eligibility.has("reason")).isFalse();
	}

	// --- the counts ------------------------------------------------------------------------------------------------------------

	@Test
	void countsEveryOrderAndEveryBookingOfThatCustomerAndNoOneElses() throws Exception {
		long mine = person("Zz Test Count Mine");
		long other = person("Zz Test Count Other");
		for (String status : List.of("PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED")) {
			order(mine, status, "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		}
		for (String status : List.of("REQUESTED", "CONFIRMED", "COMPLETED", "REJECTED", "CANCELLED")) {
			appointment(mine, status, "CONSULTATION", null);
		}
		appointment(mine, "REQUESTED", "TREATMENT", service("Zz Test Count Peel", "1500.00", "TREATMENT"));
		order(other, "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
		appointment(other, "REQUESTED", "CONSULTATION", null);

		JsonNode page = search("Zz Test Count");

		assertThat(rowOf(page, mine).get("orderCount").asInt()).isEqualTo(6);
		assertThat(rowOf(page, mine).get("bookingCount").asInt()).isEqualTo(6);
		assertThat(rowOf(page, other).get("orderCount").asInt()).isEqualTo(1);
		assertThat(rowOf(page, other).get("bookingCount").asInt()).isEqualTo(1);
	}

	@Test
	void aCountIsNotMultipliedByTheOtherKind() throws Exception {
		long customer = person("Zz Test Count Cross");
		for (int index = 0; index < 3; index++) {
			order(customer, "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 2), item("Pimple Care Cream", "3000.00", 1));
		}
		for (int index = 0; index < 4; index++) {
			appointment(customer, "REQUESTED", "CONSULTATION", null);
		}
		record(customer, "SUITABLE", 1);
		record(customer, "FOLLOW_UP", 2);

		JsonNode row = rowOf(search("Zz Test Count Cross"), customer);

		assertThat(row.get("orderCount").asInt()).as("orders, not orders times items or bookings").isEqualTo(3);
		assertThat(row.get("bookingCount").asInt()).as("bookings, not bookings times records or orders").isEqualTo(6);
	}

	// --- the eligibility column (rule R1, as the single answer gives it) -----------------------------------------------------

	private JsonNode eligibilityInList(long customer, String marker) throws Exception {
		return rowOf(search(marker), customer).get("eligibility");
	}

	@Test
	void noConsultationRecordedIsNotEligible() throws Exception {
		long customer = person("Zz Test Elig None");
		appointment(customer, "COMPLETED", "CONSULTATION", null);

		JsonNode eligibility = eligibilityInList(customer, "Zz Test Elig None");

		assertThat(eligibility.get("eligible").asBoolean()).isFalse();
		assertThat(eligibility.get("reason").asString()).as("a consultation with no outcome decides nothing").isEqualTo("NO_CONSULTATION");
	}

	@Test
	void notSuitableAndFollowUpAreNotEligibleAndSayWhy() throws Exception {
		long notSuitable = person("Zz Test Elig NotSuitable");
		record(notSuitable, "NOT_SUITABLE", 1);
		long followUp = person("Zz Test Elig FollowUp");
		record(followUp, "FOLLOW_UP", 1);

		assertThat(eligibilityInList(notSuitable, "Zz Test Elig NotSuitable").get("reason").asString()).isEqualTo("NOT_SUITABLE");
		assertThat(eligibilityInList(followUp, "Zz Test Elig FollowUp").get("reason").asString()).isEqualTo("FOLLOW_UP_NEEDED");
	}

	@Test
	void theNewestRecordDecidesSoALaterFollowUpTakesAccessAwayAndANewSuitableGivesItBack() throws Exception {
		long customer = person("Zz Test Elig Newest");
		record(customer, "SUITABLE", 10);
		record(customer, "FOLLOW_UP", 5);
		assertThat(eligibilityInList(customer, "Zz Test Elig Newest").get("eligible").asBoolean()).isFalse();

		record(customer, "SUITABLE", 1);

		assertThat(eligibilityInList(customer, "Zz Test Elig Newest").get("eligible").asBoolean()).isTrue();
	}

	@Test
	void aRevokedRecordDecidesNothingSoTheOneBeforeItDoes() throws Exception {
		long customer = person("Zz Test Elig Revoked");
		record(customer, "SUITABLE", 10);
		record(customer, "NOT_SUITABLE", true, 2, null);

		assertThat(eligibilityInList(customer, "Zz Test Elig Revoked").get("eligible").asBoolean()).isTrue();
	}

	@Test
	void whenEveryRecordIsRevokedTheReasonIsRevoked() throws Exception {
		long customer = person("Zz Test Elig AllRevoked");
		record(customer, "SUITABLE", true, 5, null);
		record(customer, "SUITABLE", true, 2, null);

		JsonNode eligibility = eligibilityInList(customer, "Zz Test Elig AllRevoked");

		assertThat(eligibility.get("eligible").asBoolean()).isFalse();
		assertThat(eligibility.get("reason").asString()).isEqualTo("REVOKED");
	}

	@Test
	void theListAndTheSingleAnswerAgreeForEveryCustomer() throws Exception {
		long none = person("Zz Test Same A");
		long suitable = person("Zz Test Same B");
		record(suitable, "SUITABLE", 4);
		long later = person("Zz Test Same C");
		record(later, "SUITABLE", 6);
		record(later, "NOT_SUITABLE", 3);
		long revoked = person("Zz Test Same D");
		record(revoked, "FOLLOW_UP", true, 2, null);
		JsonNode page = search("Zz Test Same");

		for (long customer : new long[] { none, suitable, later, revoked }) {
			JsonNode single = body(ownerGet(CUSTOMERS + "/" + customer + "/eligibility"));
			JsonNode inList = rowOf(page, customer).get("eligibility");
			assertThat(inList.get("eligible").asBoolean()).as("customer " + customer).isEqualTo(single.get("eligible").asBoolean());
			assertThat(inList.has("reason") ? inList.get("reason").asString() : null).as("customer " + customer)
					.isEqualTo(single.has("reason") && !single.get("reason").isNull() ? single.get("reason").asString() : null);
		}
	}

	// --- the order, the pages ---------------------------------------------------------------------------------------------------

	// The two spellings of Banana are the same name once case is ignored, so the one made first (the lower id) comes first, whatever
	// order the database's own collation would put capitals and small letters in.
	@Test
	void isSortedByNameIgnoringCaseThenById() throws Exception {
		person("Zz Test Sort cherry");
		person("Zz Test Sort BANANA");
		person("Zz Test Sort apple");
		person("Zz Test Sort Banana");

		List<String> names = namesIn(search("Zz Test Sort"));

		assertThat(names).containsExactly("Zz Test Sort apple", "Zz Test Sort BANANA", "Zz Test Sort Banana", "Zz Test Sort cherry");
	}

	@Test
	void aSameNameKeepsTheOrderOfTheIds() throws Exception {
		long first = person("Zz Test Tie Same");
		long second = person("Zz Test Tie Same");

		JsonNode items = search("Zz Test Tie").get("items");

		assertThat(items.get(0).get("id").asLong()).isEqualTo(first);
		assertThat(items.get(1).get("id").asLong()).isEqualTo(second);
	}

	@Test
	void isPagedAsTheOtherListsAre() throws Exception {
		for (int index = 1; index <= 5; index++) {
			person("Zz Test Paging " + index);
		}

		JsonNode first = list("q=" + encoded("Zz Test Paging") + "&page=0&size=2");
		JsonNode last = list("q=" + encoded("Zz Test Paging") + "&page=2&size=2");
		JsonNode past = list("q=" + encoded("Zz Test Paging") + "&page=3&size=2");

		assertThat(first.get("page").asInt()).isZero();
		assertThat(first.get("size").asInt()).isEqualTo(2);
		assertThat(first.get("totalItems").asLong()).isEqualTo(5);
		assertThat(first.get("totalPages").asInt()).isEqualTo(3);
		assertThat(namesIn(first)).containsExactly("Zz Test Paging 1", "Zz Test Paging 2");
		assertThat(namesIn(last)).containsExactly("Zz Test Paging 5");
		assertThat(past.get("items")).isEmpty();
		assertThat(past.get("totalItems").asLong()).isEqualTo(5);
	}

	@Test
	void aPageIsTwentyByDefault() throws Exception {
		for (int index = 0; index < 22; index++) {
			person("Zz Test Default " + String.format("%02d", index));
		}

		JsonNode page = list("q=" + encoded("Zz Test Default"));

		assertThat(page.get("size").asInt()).isEqualTo(20);
		assertThat(page.get("items")).hasSize(20);
		assertThat(page.get("totalItems").asLong()).isEqualTo(22);
	}

	@Test
	void theSizeIsOneToOneHundred() throws Exception {
		person("Zz Test Size One");

		assertThat(ownerGet(CUSTOMERS + "?size=1").status()).isEqualTo(200);
		assertThat(ownerGet(CUSTOMERS + "?size=100").status()).isEqualTo(200);
		assertThat(ownerGet(CUSTOMERS + "?size=0").status()).isEqualTo(400);
		assertThat(ownerGet(CUSTOMERS + "?size=101").status()).isEqualTo(400);
		assertThat(ownerGet(CUSTOMERS + "?size=abc").status()).isEqualTo(400);
		assertThat(ownerGet(CUSTOMERS + "?page=-1").status()).isEqualTo(400);
		assertThat(ownerGet(CUSTOMERS + "?page=abc").status()).isEqualTo(400);
	}

	// --- the search --------------------------------------------------------------------------------------------------------------

	@Test
	void findsPartOfAName() throws Exception {
		long dinuka = person("Zz Test Find Dinuka Jayawardena");
		person("Zz Test Find Shanika Fernando");

		assertThat(namesIn(search("nuka jaya"))).contains("Zz Test Find Dinuka Jayawardena");
		assertThat(rowOf(search("DINUKA"), dinuka)).isNotNull();
		assertThat(rowOf(search("zz test find dinuka"), dinuka)).as("any case").isNotNull();
		assertThat(rowOf(search("Zz Test Find Shanika"), dinuka)).isNull();
	}

	@Test
	void findsPartOfAnEmail() throws Exception {
		long customer = person("Zz Test Mail Person", "94771234567", "zz-test-mail.unique.Person@Example.LK");
		person("Zz Test Mail Other", "94771234567", "somebody.else@example.lk");

		assertThat(rowOf(search("unique.person@example"), customer)).isNotNull();
		assertThat(rowOf(search("UNIQUE.PERSON"), customer)).as("any case").isNotNull();
		assertThat(namesIn(search("zz-test-mail.unique"))).containsExactly("Zz Test Mail Person");
	}

	@Test
	void aPercentAndAnUnderscoreInAnEmailMatchThemselvesToo() throws Exception {
		long underscore = person("Zz Test Mailwild One", "94771234567", "zz-test-wild_mail@example.lk");
		person("Zz Test Mailwild Two", "94771234567", "zz-test-wildxmail@example.lk");
		long percent = person("Zz Test Mailwild Three", "94771234567", "zz-test-100%off@example.lk");
		person("Zz Test Mailwild Four", "94771234567", "zz-test-100xoff@example.lk");

		assertThat(namesIn(search("wild_mail"))).containsExactly("Zz Test Mailwild One");
		assertThat(namesIn(search("100%off"))).containsExactly("Zz Test Mailwild Three");
		assertThat(underscore).isNotEqualTo(percent);
	}

	@Test
	void findsAPhoneTypedInAnyCommonForm() throws Exception {
		long customer = person("Zz Test Phone Person", "94712345678", null);
		long other = person("Zz Test Phone Other", "94779998877", null);

		for (String typed : List.of("0712345678", "071 234 5678", "+94 71 234 5678", "94712345678", "071-234-5678", "(071) 2345678")) {
			JsonNode page = search(typed);
			assertThat(rowOf(page, customer)).as(typed).isNotNull();
			assertThat(rowOf(page, other)).as(typed).isNull();
		}
	}

	@Test
	void findsAPieceOfAPhone() throws Exception {
		long customer = person("Zz Test Piece Person", "94712345678", null);

		assertThat(rowOf(search("071234"), customer)).isNotNull();
		assertThat(rowOf(search("2345678"), customer)).isNotNull();
		assertThat(rowOf(search("0999999"), customer)).isNull();
	}

	@Test
	void textThatIsNotAPhoneIsNotSearchedAsOne() throws Exception {
		long customer = person("Zz Test Notphone Person", "94712345678", null);

		assertThat(rowOf(search("Zz Test Notphone 12345"), customer)).as("a name with digits after it is not the phone's digits").isNull();
		assertThat(rowOf(search("12"), customer)).as("two digits are too few to be a phone").isNull();
	}

	@Test
	void aPercentAndAnUnderscoreMatchThemselves() throws Exception {
		long percent = person("Zz Test Wild 100% Person");
		long underscore = person("Zz Test Wild a_b Person");
		person("Zz Test Wild axb Person");

		assertThat(namesIn(search("Zz Test Wild 100%"))).containsExactly("Zz Test Wild 100% Person");
		assertThat(namesIn(search("Zz Test Wild a_b"))).containsExactly("Zz Test Wild a_b Person");
		assertThat(rowOf(search("%"), percent)).isNotNull();
		assertThat(rowOf(search("Zz Test Wild _"), underscore)).as("a lone underscore is not 'any character'").isNull();
	}

	@Test
	void nothingMatchingIsAnEmptyPage() throws Exception {
		person("Zz Test Nomatch Person");

		JsonNode page = search("Zz Test Nomatch Nobody");

		assertThat(page.get("items")).isEmpty();
		assertThat(page.get("totalItems").asLong()).isZero();
		assertThat(page.get("totalPages").asInt()).isZero();
	}

	@Test
	void aBlankSearchIsNoSearch() throws Exception {
		long customer = person("Zz Test Blank Person");

		for (String blank : List.of("", "%20", "%20%20%09")) {
			Reply reply = ownerGet(CUSTOMERS + "?size=100&q=" + blank);
			assertThat(reply.status()).as("q=" + blank).isEqualTo(200);
		}
		assertThat(list("size=100&q=").get("totalItems").asLong()).isGreaterThanOrEqualTo(1);
		assertThat(customer).isPositive();
	}

	@Test
	void aSearchIsTrimmed() throws Exception {
		long customer = person("Zz Test Trim Person");

		assertThat(rowOf(search("  Zz Test Trim Person \t"), customer)).isNotNull();
	}

	@Test
	void aCustomerIsListedOnceHoweverManyOrdersAndBookingsItHas() throws Exception {
		long customer = person("Zz Test Once Person");
		for (int index = 0; index < 3; index++) {
			order(customer, "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1), item("Pimple Care Cream", "3000.00", 1));
			appointment(customer, "REQUESTED", "CONSULTATION", null);
			record(customer, "SUITABLE", index + 1);
		}

		JsonNode page = search("Zz Test Once");

		assertThat(page.get("totalItems").asLong()).isEqualTo(1);
		assertThat(namesIn(page)).containsExactly("Zz Test Once Person");
	}

	@Test
	void theAnswerOfASearchMatchesWhatTheDatabaseHolds() throws Exception {
		long customer = person("Zz Test Truth Person", "94712345678", "zz-test-truth@example.lk");
		Map<String, Object> stored = jdbc.queryForMap("SELECT full_name, phone, email FROM customers WHERE id = ?", customer);

		JsonNode row = rowOf(search("Zz Test Truth"), customer);

		assertThat(row.get("fullName").asString()).isEqualTo(stored.get("full_name"));
		assertThat(row.get("phone").asString()).isEqualTo(stored.get("phone"));
		assertThat(row.get("email").asString()).isEqualTo(stored.get("email"));
	}

}
