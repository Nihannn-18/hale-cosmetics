package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// The flat delivery fee comes from the setting hale.delivery.flat-fee, which is 0 until the owner sets it. Here it is
// set to Rs. 450. Only delivery orders pay it, and the server adds it (rule R7): the customer never sends a fee.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = "hale.delivery.flat-fee=450")
class OrderDeliveryFeeTests extends OrderTestBase {

	@Test
	void aDeliveryOrderPaysTheFlatFeeOnTopOfTheSubtotal() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 2)));
		body.put("fulfilmentType", "DELIVERY");
		body.put("deliveryAddress", "12 Galle Road, Panadura");

		Reply reply = place(body);

		assertThat(reply.status()).isEqualTo(201);
		JsonNode order = body(reply);
		assertThat(order.get("subtotal").asString()).isEqualTo("4000.00");
		assertThat(order.get("deliveryFee").asString()).isEqualTo("450.00");
		assertThat(order.get("total").asString()).isEqualTo("4450.00");
		Map<String, Object> saved = orderRow(order.get("orderNo").asString());
		assertThat((BigDecimal) saved.get("delivery_fee")).isEqualByComparingTo("450.00");
		assertThat((BigDecimal) saved.get("total")).isEqualByComparingTo("4450.00");
	}

	@Test
	void aCollectionOrderPaysNoFee() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");

		JsonNode order = body(place(orderBody(uniqueEmail(), List.of(line(serum, 2)))));

		assertThat(order.get("deliveryFee").asString()).isEqualTo("0.00");
		assertThat(order.get("total").asString()).isEqualTo("4000.00");
	}

	@Test
	void aFeeTheClientSendsIsIgnored() throws Exception {
		long serum = product("Zz Test Serum", "2000.00");
		Map<String, Object> body = orderBody(uniqueEmail(), List.of(line(serum, 1)));
		body.put("fulfilmentType", "DELIVERY");
		body.put("deliveryAddress", "12 Galle Road, Panadura");
		body.put("deliveryFee", "0.00");
		body.put("total", "2000.00");

		JsonNode order = body(place(body));

		assertThat(order.get("deliveryFee").asString()).isEqualTo("450.00");
		assertThat(order.get("total").asString()).isEqualTo("2450.00");
	}

}
