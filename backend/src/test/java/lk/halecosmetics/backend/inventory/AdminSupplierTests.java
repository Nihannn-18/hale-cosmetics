package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// The suppliers Hale buys raw materials from: /api/v1/admin/suppliers. A supplier is a name and, if the owner has it, a phone.
class AdminSupplierTests extends AdminInventoryTestBase {

	@Test
	void createsASupplierAndSaysWhereItIs() throws Exception {
		Reply reply = postJson(SUPPLIERS, Map.of("name", "Zz Test Colombo Chemicals", "phone", "0112345678"));

		assertThat(reply.status()).isEqualTo(201);
		JsonNode created = body(reply);
		assertThat(created.get("name").asString()).isEqualTo("Zz Test Colombo Chemicals");
		assertThat(created.get("phone").asString()).isEqualTo("0112345678");
		assertThat(reply.headers().firstValue("Location")).hasValue("http://localhost:" + port + SUPPLIERS + "/" + created.get("id").asLong());
		assertThat(created.propertyNames()).containsExactlyInAnyOrder("id", "name", "phone");
	}

	@Test
	void aPhoneIsOptionalAndLeftOutWhenThereIsNone() throws Exception {
		JsonNode created = body(postJson(SUPPLIERS, Map.of("name", "Zz Test No Phone")));
		JsonNode blank = body(postJson(SUPPLIERS, Map.of("name", "Zz Test Blank Phone", "phone", "   ")));

		assertThat(created.has("phone")).isFalse();
		assertThat(blank.has("phone")).isFalse();
	}

	@Test
	void whatIsTypedIsTrimmed() throws Exception {
		JsonNode created = body(postJson(SUPPLIERS, Map.of("name", "  Zz Test Trimmed  ", "phone", " 0112345678 ")));

		assertThat(created.get("name").asString()).isEqualTo("Zz Test Trimmed");
		assertThat(created.get("phone").asString()).isEqualTo("0112345678");
	}

	@Test
	void listsTheSuppliersByNameIgnoringCase() throws Exception {
		createSupplier("Zz Test b second");
		createSupplier("Zz Test C third");
		createSupplier("Zz Test A first");

		JsonNode all = body(ownerGet(SUPPLIERS));

		java.util.List<String> mine = namesIn(all).stream().filter(name -> name.startsWith("Zz Test")).toList();
		assertThat(mine).containsExactly("Zz Test A first", "Zz Test b second", "Zz Test C third");
	}

	@Test
	void aNameThatExistsIsRefusedIgnoringCase() throws Exception {
		createSupplier("Zz Test Twin");

		Reply again = postJson(SUPPLIERS, Map.of("name", "zz test TWIN"));

		assertThat(again.status()).isEqualTo(409);
		assertThat(body(again).get("code").asString()).isEqualTo("SUPPLIER_EXISTS");
	}

	@Test
	void aBlankOrTooLongNameOrPhoneIsRefusedWithTheField() throws Exception {
		Reply blank = postJson(SUPPLIERS, Map.of("name", "   "));
		Reply longName = postJson(SUPPLIERS, Map.of("name", "Zz Test " + "x".repeat(150)));
		Reply longPhone = postJson(SUPPLIERS, Map.of("name", "Zz Test Phone", "phone", "0".repeat(21)));

		assertThat(blank.status()).isEqualTo(400);
		assertThat(names(body(blank).get("fieldErrors"))).contains("name");
		assertThat(longName.status()).isEqualTo(400);
		assertThat(names(body(longName).get("fieldErrors"))).contains("name");
		assertThat(longPhone.status()).isEqualTo(400);
		assertThat(names(body(longPhone).get("fieldErrors"))).contains("phone");
	}

	@Test
	void renamesASupplierButNotToAnotherOnesName() throws Exception {
		long id = createSupplier("Zz Test Old");
		createSupplier("Zz Test Other");

		Reply renamed = putJson(SUPPLIERS + "/" + id, Map.of("name", "Zz Test New", "phone", "0771234567"));
		Reply clash = putJson(SUPPLIERS + "/" + id, Map.of("name", "zz test other"));
		Reply sameNameKept = putJson(SUPPLIERS + "/" + id, Map.of("name", "Zz Test New"));

		assertThat(renamed.status()).isEqualTo(200);
		assertThat(body(renamed).get("name").asString()).isEqualTo("Zz Test New");
		assertThat(body(renamed).get("phone").asString()).isEqualTo("0771234567");
		assertThat(clash.status()).isEqualTo(409);
		assertThat(body(clash).get("code").asString()).isEqualTo("SUPPLIER_EXISTS");
		assertThat(sameNameKept.status()).isEqualTo(200);
		assertThat(body(sameNameKept).has("phone")).isFalse();
	}

	@Test
	void aSupplierThatDoesNotExistIs404AndAnIdThatIsNotANumberIs400() throws Exception {
		assertThat(putJson(SUPPLIERS + "/999999999", Map.of("name", "Zz Test Nobody")).status()).isEqualTo(404);
		assertThat(putJson(SUPPLIERS + "/abc", Map.of("name", "Zz Test Nobody")).status()).isEqualTo(400);
	}
}
