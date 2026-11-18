package lk.halecosmetics.backend.booking;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;
import tools.jackson.databind.JsonNode;

// GET /api/v1/admin/resources: the people and rooms an appointment can be confirmed on, for the owner's Confirm and Reschedule
// dialogs (one resource per appointment, chosen when it is confirmed). Only the active ones can be chosen.
class AdminResourceTests extends AdminBookingTestBase {

	private static final String RESOURCES = "/api/v1/admin/resources";

	private List<JsonNode> list() throws Exception {
		Reply reply = ownerGet(RESOURCES);
		assertThat(reply.status()).isEqualTo(200);
		List<JsonNode> all = new ArrayList<>();
		body(reply).forEach(all::add);
		return all;
	}

	@Test
	void theSeededStaffMemberAndRoomAreListedWithWhatTheDialogNeeds() throws Exception {
		List<JsonNode> all = list();

		JsonNode staff = all.stream().filter(r -> r.get("id").asLong() == staffId()).findFirst().orElseThrow();
		assertThat(staff.get("name").asString()).isEqualTo("Owner / therapist");
		assertThat(staff.get("type").asString()).isEqualTo("STAFF");
		assertThat(all).anyMatch(r -> r.get("type").asString().equals("ROOM") && r.get("name").asString().equals("Treatment room"));
		List<String> keys = new ArrayList<>();
		staff.propertyNames().forEach(keys::add);
		assertThat(keys).containsExactlyInAnyOrder("id", "name", "type");
	}

	@Test
	void theyComeInTheOrderTheyWereAddedSoTheFirstStaffMemberIsFirstAmongStaff() throws Exception {
		long later = insertResource("Zz Test later staff", "STAFF");

		List<Long> ids = list().stream().map(r -> r.get("id").asLong()).toList();

		assertThat(ids).isSorted();
		assertThat(ids.indexOf(staffId())).isLessThan(ids.indexOf(later));
	}

	@Test
	void aResourceThatIsSwitchedOffCannotBeChosenSoItIsNotListed() throws Exception {
		long off = insertResource("Zz Test switched off", "ROOM");
		jdbc.update("UPDATE resources SET active = FALSE WHERE id = ?", off);
		long on = insertResource("Zz Test switched on", "ROOM");

		List<Long> ids = list().stream().map(r -> r.get("id").asLong()).toList();

		assertThat(ids).contains(on).doesNotContain(off);
	}

	@Test
	void withoutALoginTheAnswerIs401AndACustomerIs403() throws Exception {
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		assertThat(http.get(RESOURCES).status()).isEqualTo(401);
		assertThat(http.get(RESOURCES, customer.headers()).status()).isEqualTo(403);
	}
}
