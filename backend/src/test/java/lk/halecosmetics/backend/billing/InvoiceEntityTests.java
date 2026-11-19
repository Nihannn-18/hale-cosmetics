package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import org.junit.jupiter.api.Test;

// What an invoice does on its own, with no database and no web: it works out its own totals from its lines, starts Unpaid, follows
// the payments (rule R4) and, once void, stays void. The service checks these things first; the entity refuses them too.
class InvoiceEntityTests {

	private static Invoice invoice(String discount, Invoice.Line... lines) {
		return Invoice.issue("HC-0001", null, null, null, LocalDate.of(2026, 11, 19), List.of(lines), new BigDecimal(discount));
	}

	private static Invoice twoThousand() {
		return invoice("0", new Invoice.Line("Alpha Arbutin Serum", 1, new BigDecimal("2000.00")));
	}

	@Test
	void copiesEachLineAndWorksOutItsTotalFromThePriceAndTheQuantity() {
		Invoice invoice = invoice("0", new Invoice.Line("Alpha Arbutin Serum", 3, new BigDecimal("1999.99")), new Invoice.Line("Delivery", 1, new BigDecimal("450")));

		assertThat(invoice.getLines()).hasSize(2);
		assertThat(invoice.getLines().get(0).getDescription()).isEqualTo("Alpha Arbutin Serum");
		assertThat(invoice.getLines().get(0).getQuantity()).isEqualTo(3);
		assertThat(invoice.getLines().get(0).getUnitPrice()).isEqualByComparingTo("1999.99");
		assertThat(invoice.getLines().get(0).getLineTotal()).isEqualByComparingTo("5999.97");
		assertThat(invoice.getLines().get(1).getUnitPrice().toPlainString()).isEqualTo("450.00");
		assertThat(invoice.getLines().get(1).getLineTotal().toPlainString()).isEqualTo("450.00");
	}

	@Test
	void theSubtotalIsTheLinesAddedUpAndTheTotalIsTheSubtotalLessTheDiscount() {
		Invoice invoice = invoice("500.5", new Invoice.Line("A", 2, new BigDecimal("2000.00")), new Invoice.Line("B", 1, new BigDecimal("0.50")));

		assertThat(invoice.getSubtotal().toPlainString()).isEqualTo("4000.50");
		assertThat(invoice.getDiscount().toPlainString()).isEqualTo("500.50");
		assertThat(invoice.getTotal().toPlainString()).isEqualTo("3500.00");
	}

	@Test
	void startsUnpaidWithItsNumberAndDate() {
		Invoice invoice = twoThousand();

		assertThat(invoice.getStatus()).isEqualTo(InvoiceStatus.UNPAID);
		assertThat(invoice.getInvoiceNo()).isEqualTo("HC-0001");
		assertThat(invoice.getIssueDate()).isEqualTo(LocalDate.of(2026, 11, 19));
		assertThat(invoice.getVoidedReason()).isNull();
	}

	@Test
	void whatIsOwedIsTheTotalLessWhatHasBeenPaid() {
		Invoice invoice = twoThousand();

		assertThat(invoice.balance(new BigDecimal("0.00")).toPlainString()).isEqualTo("2000.00");
		assertThat(invoice.balance(new BigDecimal("750.25")).toPlainString()).isEqualTo("1249.75");
		assertThat(invoice.balance(new BigDecimal("2000.00")).toPlainString()).isEqualTo("0.00");
	}

	@Test
	void followingThePaymentsMovesTheStatusAndNothingElseDoes() {
		Invoice invoice = twoThousand();

		invoice.followPayments(new BigDecimal("500.00"));
		assertThat(invoice.getStatus()).isEqualTo(InvoiceStatus.PARTIALLY_PAID);
		invoice.followPayments(new BigDecimal("2000.00"));
		assertThat(invoice.getStatus()).isEqualTo(InvoiceStatus.PAID);
	}

	@Test
	void followingMoreThanTheTotalIsABugNotAStatus() {
		Invoice invoice = twoThousand();

		assertThatThrownBy(() -> invoice.followPayments(new BigDecimal("2000.01"))).isInstanceOf(IllegalStateException.class);
		assertThat(invoice.getStatus()).isEqualTo(InvoiceStatus.UNPAID);
	}

	@Test
	void voidingMakesItVoidWithItsReasonAndAVoidInvoiceOwesNothing() {
		Invoice invoice = twoThousand();

		invoice.voidFor("Issued against the wrong order");

		assertThat(invoice.getStatus()).isEqualTo(InvoiceStatus.VOID);
		assertThat(invoice.getVoidedReason()).isEqualTo("Issued against the wrong order");
		assertThat(invoice.balance(new BigDecimal("500.00")).toPlainString()).isEqualTo("0.00");
	}

	@Test
	void aVoidInvoiceCannotBeVoidedAgainOrFollowPayments() {
		Invoice invoice = twoThousand();
		invoice.voidFor("First reason");

		assertThatThrownBy(() -> invoice.voidFor("Second reason")).isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> invoice.followPayments(new BigDecimal("100.00"))).isInstanceOf(IllegalStateException.class);
		assertThat(invoice.getVoidedReason()).isEqualTo("First reason");
		assertThat(invoice.getStatus()).isEqualTo(InvoiceStatus.VOID);
	}
}
