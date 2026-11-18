package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;

// Everything under /api/v1/admin/** is the owner's: no login is 401 and a customer is 403.
class InventoryAccessTests extends AdminInventoryTestBase {

	@Test
	void withoutALoginTheAnswerIs401AndACustomerIs403() throws Exception {
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);
		long supplier = createSupplier("Zz Test Access Supplier");
		long material = createMaterial("Zz Test Access Material", java.util.Map.of());

		for (String path : List.of(SUPPLIERS, MATERIALS, MATERIALS + "/low-stock", MATERIALS + "/" + material)) {
			assertThat(http.get(path).status()).as(path + " guest").isEqualTo(401);
			assertThat(http.get(path, customer.headers()).status()).as(path + " customer").isEqualTo(403);
		}
		assertThat(http.post(SUPPLIERS, "{\"name\":\"Zz Test Sneaky\"}", customer.headers()).status()).isEqualTo(403);
		assertThat(http.post(MATERIALS, "{}", customer.headers()).status()).isEqualTo(403);
		assertThat(http.put(SUPPLIERS + "/" + supplier, "{\"name\":\"Zz Test Sneaky\"}", customer.headers()).status()).isEqualTo(403);
		assertThat(http.put(MATERIALS + "/" + material, "{}", customer.headers()).status()).isEqualTo(403);
	}
}
