package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

// With nothing configured (the state before the owner confirms the address, the email, the bank account and the terms) the invoice
// prints only what is known: the name and the phone. It never prints a blank, "null" or a made-up placeholder, and it never sends a
// customer's money to half an account.
class InvoicePdfUnconfiguredTests extends InvoicePdfTestBase {

	@Test
	void printsOnlyTheNameAndPhoneAndNothingElseOfTheBusiness() throws Exception {
		byte[] bytes = pdfBytes(invoiceFor(anOrder("CONFIRMED")));
		String text = textOf(bytes);
		keepSample("order-unconfigured", bytes);

		assertThat(has(text, "HALE Cosmetics & Aesthetics", "0777654756")).as(text).isTrue();
		assertThat(flat(text)).doesNotContain("terms").doesNotContain("hello@").doesNotContain("null").doesNotContain("placeholder");
		assertThat(has(text, "HALE Cosmetics & Aesthetics \u00B7 0777654756")).as("the footer line has only what is known").isTrue();
	}

	@Test
	void aBankTransferOrderHasNoBankBlockWhenTheAccountIsNotConfirmed() throws Exception {
		long order = anOrder("CONFIRMED");
		jdbc.update("UPDATE orders SET payment_preference = 'BANK_TRANSFER' WHERE id = ?", order);

		String text = textOf(pdfBytes(invoiceFor(order)));

		assertThat(has(text, "Payment method", "Bank transfer")).as(text).isTrue();
		assertThat(flat(text)).doesNotContain("bankdetails").doesNotContain("accountno");
	}

	@Test
	void aCustomerWithNoEmailOrAddressHasOnlyTheNameAndPhone() throws Exception {
		long customer = jdbc.queryForObject("INSERT INTO customers (full_name, phone) VALUES ('Zz Test Plain Customer', '94771234567') RETURNING id", Long.class);

		String text = textOf(pdfBytes(invoiceFor(order(customer, "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)))));

		assertThat(has(text, "Billed to", "Zz Test Plain Customer", "94771234567")).as(text).isTrue();
		assertThat(flat(text)).doesNotContain("null");
	}

	@Test
	void aDeliveryOrderPrintsTheDeliveryAddressWhenTheCustomerHasNone() throws Exception {
		long customer = customer("Zz Test Delivery Customer");

		String text = textOf(pdfBytes(invoiceFor(order(customer, "CONFIRMED", "450.00", item("Alpha Arbutin Serum", "2000.00", 1)))));

		assertThat(has(text, "Billed to", "12 Galle Road, Panadura")).as(text).isTrue();
	}
}
