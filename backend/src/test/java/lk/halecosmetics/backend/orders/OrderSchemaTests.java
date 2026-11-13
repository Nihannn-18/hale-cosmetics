package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

// The orders tables protect themselves: even code that forgot a rule cannot save an order whose totals do not add up,
// a delivery with no address, or a status that is not in the lifecycle. These tests talk to the database directly.
class OrderSchemaTests extends OrderTestBase {

	private long customerId() {
		return jdbc.queryForObject("""
				INSERT INTO customers (full_name, phone, email) VALUES ('Schema Test', '94771234567', ?)
				RETURNING id""", Long.class, uniqueEmail());
	}

	private long insertOrder(long customerId, String orderNo, String fulfilment, String address, String payment,
			String status, String subtotal, String deliveryFee, String total) {
		return jdbc.queryForObject("""
				INSERT INTO orders (order_no, customer_id, fulfilment_type, delivery_address, payment_preference, status,
				  subtotal, delivery_fee, total)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id""", Long.class, orderNo, customerId, fulfilment, address,
				payment, status, new BigDecimal(subtotal), new BigDecimal(deliveryFee), new BigDecimal(total));
	}

	private long validOrder(long customerId, String orderNo) {
		return insertOrder(customerId, orderNo, "COLLECTION", null, "CASH", "PLACED", "100.00", "0.00", "100.00");
	}

	private void insertItem(long orderId, long productId, int quantity, String unitPrice, String lineTotal) {
		jdbc.update("""
				INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity, line_total)
				VALUES (?, ?, 'Zz Test Item', ?, ?, ?)""", orderId, productId, new BigDecimal(unitPrice), quantity,
				new BigDecimal(lineTotal));
	}

	@Test
	void anOrderIsSavedWhenTheTotalsAddUp() {
		long id = insertOrder(customerId(), "ORD-T00001", "DELIVERY", "12 Galle Road", "BANK_TRANSFER", "PLACED",
				"100.00", "450.00", "550.00");

		assertThat(id).isPositive();
	}

	@Test
	void theTotalMustBeTheSubtotalPlusTheDeliveryFee() {
		long customer = customerId();

		assertThatThrownBy(() -> insertOrder(customer, "ORD-T00002", "COLLECTION", null, "CASH", "PLACED", "100.00",
				"0.00", "90.00")).isInstanceOf(DataIntegrityViolationException.class)
				.hasMessageContaining("ck_orders_total");
	}

	@Test
	void aDeliveryOrderMustHaveAnAddress() {
		long customer = customerId();

		assertThatThrownBy(() -> insertOrder(customer, "ORD-T00003", "DELIVERY", null, "CASH", "PLACED", "100.00",
				"0.00", "100.00")).isInstanceOf(DataIntegrityViolationException.class)
				.hasMessageContaining("ck_orders_delivery_address");
	}

	@Test
	void aCollectionOrderNeedsNoAddress() {
		assertThat(validOrder(customerId(), "ORD-T00004")).isPositive();
	}

	@Test
	void theStatusMustBeOneOfTheSixInTheLifecycle() {
		long customer = customerId();

		for (String status : new String[] { "PLACED", "CONFIRMED", "READY", "DISPATCHED", "COMPLETED", "CANCELLED" }) {
			assertThat(insertOrder(customer, "ORD-T" + status, "COLLECTION", null, "CASH", status, "100.00", "0.00",
					"100.00")).isPositive();
		}
		assertThatThrownBy(() -> insertOrder(customer, "ORD-T00005", "COLLECTION", null, "CASH", "SHIPPED", "100.00",
				"0.00", "100.00")).isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void theFulfilmentTypeAndPaymentPreferenceAreChecked() {
		long customer = customerId();

		assertThatThrownBy(() -> insertOrder(customer, "ORD-T00006", "COURIER", null, "CASH", "PLACED", "100.00",
				"0.00", "100.00")).isInstanceOf(DataIntegrityViolationException.class);
		assertThatThrownBy(() -> insertOrder(customer, "ORD-T00007", "COLLECTION", null, "CARD", "PLACED", "100.00",
				"0.00", "100.00")).isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void anOrderNumberCanBeUsedOnlyOnce() {
		long customer = customerId();
		validOrder(customer, "ORD-T00008");

		assertThatThrownBy(() -> validOrder(customer, "ORD-T00008")).isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void anOrderBelongsToACustomerThatExists() {
		assertThatThrownBy(() -> validOrder(999_999_999L, "ORD-T00009"))
				.isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void aLineTotalMustBeTheUnitPriceTimesTheQuantity() {
		long order = validOrder(customerId(), "ORD-T00010");
		long product = product("Zz Test Schema", "2000.00");

		insertItem(order, product, 2, "2000.00", "4000.00");
		assertThatThrownBy(() -> insertItem(order, product, 2, "2000.00", "3000.00"))
				.isInstanceOf(DataIntegrityViolationException.class).hasMessageContaining("ck_order_items_total");
	}

	@Test
	void aLineMustOrderAtLeastOne() {
		long order = validOrder(customerId(), "ORD-T00011");
		long product = product("Zz Test Schema", "2000.00");

		assertThatThrownBy(() -> insertItem(order, product, 0, "2000.00", "0.00"))
				.isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void aLineMustPointAtARealProductAndAnExistingOrder() {
		long order = validOrder(customerId(), "ORD-T00012");

		assertThatThrownBy(() -> insertItem(order, 999_999_999L, 1, "10.00", "10.00"))
				.isInstanceOf(DataIntegrityViolationException.class);
		assertThatThrownBy(() -> insertItem(999_999_999L, product("Zz Test Schema", "10.00"), 1, "10.00", "10.00"))
				.isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void deletingAnOrderDeletesItsLines() {
		long order = validOrder(customerId(), "ORD-T00013");
		insertItem(order, product("Zz Test Schema", "100.00"), 1, "100.00", "100.00");

		jdbc.update("DELETE FROM orders WHERE id = ?", order);

		assertThat(jdbc.queryForObject("SELECT count(*) FROM order_items WHERE order_id = ?", Long.class, order))
				.isZero();
	}

	@Test
	void everyStatusHasItsOwnDateColumnAndANewOrderHasNoneYet() {
		long id = validOrder(customerId(), "ORD-T00014");

		Map<String, Object> row = jdbc.queryForMap("SELECT * FROM orders WHERE id = ?", id);

		for (String column : new String[] { "confirmed_at", "ready_at", "dispatched_at", "completed_at", "cancelled_at" }) {
			assertThat(row).as(column).containsKey(column);
			assertThat(row.get(column)).as(column).isNull();
		}
		jdbc.update("UPDATE orders SET confirmed_at = now(), ready_at = now(), dispatched_at = now(), completed_at = now(),"
				+ " cancelled_at = now() WHERE id = ?", id);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM orders WHERE id = ? AND completed_at IS NOT NULL", Long.class,
				id)).isEqualTo(1);
	}

	@Test
	void orderNumbersComeFromASequenceThatOnlyGoesUp() {
		long first = jdbc.queryForObject("SELECT nextval('order_no_seq')", Long.class);
		long second = jdbc.queryForObject("SELECT nextval('order_no_seq')", Long.class);

		assertThat(second).isGreaterThan(first);
	}

}
