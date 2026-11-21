package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

import tools.jackson.databind.JsonNode;

// The bank details come from settings (BANK_NAME, BANK_ACCOUNT_NAME, BANK_ACCOUNT_NUMBER). They are only shown for a
// bank transfer, and only when all three are set. Here they are set, with made-up values.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"hale.bank.name=Test Bank PLC", "hale.bank.account-name=Hale Test Account", "hale.bank.account-number=000123456" })
class OrderBankDetailsTests extends OrderTestBase {

	@Test
	void aBankTransferOrderShowsTheBankDetailsAndTheOrderNumberAsTheReference() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("paymentPreference", "BANK_TRANSFER");

		JsonNode order = body(place(body));

		JsonNode bank = order.get("bankTransferDetails");
		assertThat(bank.get("bank").asString()).isEqualTo("Test Bank PLC");
		assertThat(bank.get("accountName").asString()).isEqualTo("Hale Test Account");
		assertThat(bank.get("accountNumber").asString()).isEqualTo("000123456");
		assertThat(bank.get("note").asString())
				.isEqualTo("Use " + order.get("orderNo").asString() + " as the payment reference.");
	}

	@Test
	void aLookedUpBankTransferOrderShowsTheBankDetailsAgainSoTheCustomerCanPayLater() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("paymentPreference", "BANK_TRANSFER");
		String orderNo = orderNoOf(place(body));

		JsonNode looked = body(lookup(orderNo, "0771234567"));

		assertThat(looked.get("bankTransferDetails").get("accountNumber").asString()).isEqualTo("000123456");
		assertThat(looked.get("bankTransferDetails").get("note").asString())
				.isEqualTo("Use " + orderNo + " as the payment reference.");
	}

	@Test
	void aCashOrderShowsNoBankDetails() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		JsonNode order = body(place(orderBody(uniqueEmail(), List.of(line(serum, 1)))));

		assertThat(order.has("bankTransferDetails")).isFalse();
	}

}
