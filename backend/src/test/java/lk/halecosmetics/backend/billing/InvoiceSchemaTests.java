package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

// What the database itself refuses, whatever the code does (V8__billing.sql): an invoice for no source or two, a total that is
// not the subtotal less the discount, one live invoice per order or appointment, a payment of nothing. The rows are written
// directly, so these hold even if the billing code is wrong.
class InvoiceSchemaTests extends AdminBillingTestBase {

	private static final String COLUMNS = "(invoice_no, customer_id, order_id, appointment_id, subtotal, discount, total, status, voided_reason)";

	private long insertInvoice(String number, long customerId, Long orderId, Long appointmentId, String subtotal, String discount, String total,
			String status, String voidedReason) {
		return jdbc.queryForObject("INSERT INTO invoices " + COLUMNS
				+ " VALUES (?, ?, ?, ?, ?::numeric, ?::numeric, ?::numeric, ?, ?) RETURNING id", Long.class, number, customerId, orderId,
				appointmentId, subtotal, discount, total, status, voidedReason);
	}

	private long goodInvoiceFor(long orderId, long customerId, String number) {
		return insertInvoice(number, customerId, orderId, null, "100.00", "0.00", "100.00", "UNPAID", null);
	}

	private void refused(String sql, Object... arguments) {
		assertThatThrownBy(() -> jdbc.update(sql, arguments)).isInstanceOf(DataIntegrityViolationException.class);
	}

	private void refusedInvoice(String number, long customerId, Long orderId, Long appointmentId, String subtotal, String discount, String total,
			String status, String voidedReason) {
		assertThatThrownBy(() -> insertInvoice(number, customerId, orderId, appointmentId, subtotal, discount, total, status, voidedReason))
				.isInstanceOf(DataIntegrityViolationException.class);
	}

	@Test
	void anInvoiceIsForExactlyOneOfAnOrderOrAnAppointment() {
		long customer = customer();
		long order = order(customer, "COMPLETED", "0.00");
		long appointment = appointment(customer, "COMPLETED", "CONSULTATION", null);

		refusedInvoice("HC-9001", customer, null, null, "100.00", "0.00", "100.00", "UNPAID", null);
		refusedInvoice("HC-9002", customer, order, appointment, "100.00", "0.00", "100.00", "UNPAID", null);
		assertThat(insertInvoice("HC-9003", customer, order, null, "100.00", "0.00", "100.00", "UNPAID", null)).isPositive();
		assertThat(insertInvoice("HC-9004", customer, null, appointment, "100.00", "0.00", "100.00", "UNPAID", null)).isPositive();
	}

	@Test
	void theTotalIsTheSubtotalLessTheDiscountAndMoreThanNothing() {
		long customer = customer();
		long a = order(customer, "COMPLETED", "0.00");
		long b = order(customer, "COMPLETED", "0.00");
		long c = order(customer, "COMPLETED", "0.00");
		long d = order(customer, "COMPLETED", "0.00");

		refusedInvoice("HC-9011", customer, a, null, "100.00", "0.00", "99.99", "UNPAID", null);
		refusedInvoice("HC-9012", customer, a, null, "100.00", "10.00", "100.00", "UNPAID", null);
		refusedInvoice("HC-9013", customer, a, null, "100.00", "100.00", "0.00", "UNPAID", null);
		refusedInvoice("HC-9014", customer, a, null, "100.00", "-5.00", "105.00", "UNPAID", null);
		refusedInvoice("HC-9015", customer, a, null, "0.00", "0.00", "0.00", "UNPAID", null);
		assertThat(insertInvoice("HC-9016", customer, b, null, "100.00", "10.00", "90.00", "UNPAID", null)).isPositive();
		assertThat(insertInvoice("HC-9017", customer, c, null, "100.00", "99.99", "0.01", "UNPAID", null)).isPositive();
		assertThat(insertInvoice("HC-9018", customer, d, null, "0.01", "0.00", "0.01", "UNPAID", null)).isPositive();
	}

	@Test
	void theStatusIsOneOfTheFourAndOnlyAVoidInvoiceHasAReason() {
		long customer = customer();
		long a = order(customer, "COMPLETED", "0.00");
		long b = order(customer, "COMPLETED", "0.00");
		long c = order(customer, "COMPLETED", "0.00");
		long d = order(customer, "COMPLETED", "0.00");

		refusedInvoice("HC-9021", customer, a, null, "100.00", "0.00", "100.00", "SETTLED", null);
		refusedInvoice("HC-9022", customer, a, null, "100.00", "0.00", "100.00", "VOID", null);
		refusedInvoice("HC-9023", customer, a, null, "100.00", "0.00", "100.00", "UNPAID", "Because");
		refusedInvoice("HC-9024", customer, a, null, "100.00", "0.00", "100.00", "PAID", "Because");
		assertThat(insertInvoice("HC-9025", customer, b, null, "100.00", "0.00", "100.00", "UNPAID", null)).isPositive();
		assertThat(insertInvoice("HC-9026", customer, c, null, "100.00", "0.00", "100.00", "PARTIALLY_PAID", null)).isPositive();
		assertThat(insertInvoice("HC-9027", customer, d, null, "100.00", "0.00", "100.00", "PAID", null)).isPositive();
		long e = order(customer, "COMPLETED", "0.00");
		assertThat(insertInvoice("HC-9029", customer, e, null, "100.00", "0.00", "100.00", "VOID", "Issued against the wrong order")).isPositive();
	}

	@Test
	void anInvoiceNumberIsUniqueAndHasTheHcForm() {
		long customer = customer();
		long a = order(customer, "COMPLETED", "0.00");
		long b = order(customer, "COMPLETED", "0.00");
		goodInvoiceFor(a, customer, "HC-9031");

		refusedInvoice("HC-9031", customer, b, null, "100.00", "0.00", "100.00", "UNPAID", null);
		for (String bad : new String[] { "INV-2026-0184", "HC-1", "hc-0001", "HC-00A1", "HC-", "" }) {
			refusedInvoice(bad, customer, b, null, "100.00", "0.00", "100.00", "UNPAID", null);
		}
		assertThat(insertInvoice("HC-100000", customer, b, null, "100.00", "0.00", "100.00", "UNPAID", null)).isPositive();
	}

	@Test
	void anOrderOrAnAppointmentHasOneLiveInvoiceAndAVoidOneFreesTheLink() {
		long customer = customer();
		long order = order(customer, "COMPLETED", "0.00");
		long appointment = appointment(customer, "COMPLETED", "CONSULTATION", null);
		long first = goodInvoiceFor(order, customer, "HC-9041");
		long second = insertInvoice("HC-9042", customer, null, appointment, "100.00", "0.00", "100.00", "UNPAID", null);

		refusedInvoice("HC-9043", customer, order, null, "100.00", "0.00", "100.00", "UNPAID", null);
		refusedInvoice("HC-9044", customer, null, appointment, "100.00", "0.00", "100.00", "PARTIALLY_PAID", null);
		markVoid(first, "Wrong customer");
		markVoid(second, "Wrong customer");

		assertThat(goodInvoiceFor(order, customer, "HC-9045")).isPositive();
		assertThat(insertInvoice("HC-9046", customer, null, appointment, "100.00", "0.00", "100.00", "UNPAID", null)).isPositive();
		assertThat(jdbc.queryForObject("SELECT count(*) FROM invoices WHERE order_id = ?", Integer.class, order)).isEqualTo(2);
	}

	@Test
	void anInvoicePointsAtARealCustomerOrderAndAppointment() {
		long customer = customer();
		long order = order(customer, "COMPLETED", "0.00");

		// A real order with a customer that does not exist, so only the customer can be what the database refuses.
		refusedInvoice("HC-9051", 999_999_999L, order, null, "100.00", "0.00", "100.00", "UNPAID", null);
		refusedInvoice("HC-9052", customer, 999_999_999L, null, "100.00", "0.00", "100.00", "UNPAID", null);
		refusedInvoice("HC-9053", customer, null, 999_999_999L, "100.00", "0.00", "100.00", "UNPAID", null);
	}

	@Test
	void aLineHasAQuantityAPriceThatIsNotNegativeAndAnExactTotal() {
		long customer = customer();
		long invoice = goodInvoiceFor(order(customer, "COMPLETED", "0.00"), customer, "HC-9061");
		String insert = "INSERT INTO invoice_lines (invoice_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, ?::numeric, ?::numeric)";

		refused(insert, invoice, "Serum", 0, "10.00", "0.00");
		refused(insert, invoice, "Serum", -1, "10.00", "-10.00");
		refused(insert, invoice, "Serum", 2, "-10.00", "-20.00");
		refused(insert, invoice, "Serum", 2, "10.00", "19.99");
		refused(insert, invoice, "Serum", 2, "10.00", "21.00");
		refused(insert, invoice, "", 1, "10.00", "10.00");
		refused(insert, invoice, "   ", 1, "10.00", "10.00");
		assertThat(jdbc.update(insert, invoice, "Serum", 2, "10.00", "20.00")).isEqualTo(1);
		assertThat(jdbc.update(insert, invoice, "Delivery", 1, "0.00", "0.00")).isEqualTo(1);
		refused(insert, 999_999_999L, "Serum", 1, "10.00", "10.00");
	}

	@Test
	void aPaymentIsOfACashOrBankTransferMethodAndMoreThanNothing() {
		long customer = customer();
		long invoice = goodInvoiceFor(order(customer, "COMPLETED", "0.00"), customer, "HC-9071");
		String insert = "INSERT INTO payments (invoice_id, method, amount, paid_on) VALUES (?, ?, ?::numeric, DATE '2026-11-20')";

		refused(insert, invoice, "CARD", "10.00");
		refused(insert, invoice, "cash", "10.00");
		refused(insert, invoice, "CASH", "0.00");
		refused(insert, invoice, "CASH", "-10.00");
		refused(insert, 999_999_999L, "CASH", "10.00");
		assertThat(jdbc.update(insert, invoice, "CASH", "10.00")).isEqualTo(1);
		assertThat(jdbc.update(insert, invoice, "BANK_TRANSFER", "0.01")).isEqualTo(1);
	}

	@Test
	void anInvoiceWithPaymentsCannotBeDeleted() {
		long customer = customer();
		long invoice = goodInvoiceFor(order(customer, "COMPLETED", "0.00"), customer, "HC-9081");
		payment(invoice, "CASH", "10.00", "2026-11-20", null);

		refused("DELETE FROM invoices WHERE id = ?", invoice);
	}

	@Test
	void theInvoiceNumberSequenceHandsOutEachNumberOnce() {
		long first = jdbc.queryForObject("SELECT nextval('invoice_no_seq')", Long.class);
		long second = jdbc.queryForObject("SELECT nextval('invoice_no_seq')", Long.class);

		assertThat(second).isEqualTo(first + 1);
		assertThat(first).isPositive();
	}

	@Test
	void everyBillingTableHasAnIdAndBothTimestamps() {
		for (String table : new String[] { "invoices", "invoice_lines", "payments" }) {
			assertThat(jdbc.queryForList("SELECT column_name FROM information_schema.columns WHERE table_name = ?", String.class, table))
					.as(table).contains("id", "created_at", "updated_at");
		}
	}
}
