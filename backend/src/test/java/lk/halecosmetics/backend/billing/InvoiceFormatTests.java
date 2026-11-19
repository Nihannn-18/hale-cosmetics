package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.time.LocalDate;

import org.junit.jupiter.api.Test;

// How an invoice writes money, dates and words. Plain unit tests, no database.
class InvoiceFormatTests {

	@Test
	void wholeRupeesHaveNoCents() {
		assertThat(InvoiceFormat.rupees(new BigDecimal("2000.00"))).isEqualTo("Rs. 2,000");
		assertThat(InvoiceFormat.rupees(new BigDecimal("0.00"))).isEqualTo("Rs. 0");
		assertThat(InvoiceFormat.rupees(new BigDecimal("450"))).isEqualTo("Rs. 450");
	}

	@Test
	void centsAreKeptWhenThereAreAnyIncludingATrailingZero() {
		assertThat(InvoiceFormat.rupees(new BigDecimal("1750.50"))).isEqualTo("Rs. 1,750.50");
		assertThat(InvoiceFormat.rupees(new BigDecimal("0.05"))).isEqualTo("Rs. 0.05");
		assertThat(InvoiceFormat.rupees(new BigDecimal("5249.50"))).isEqualTo("Rs. 5,249.50");
	}

	@Test
	void thousandsAreGroupedFromTheRight() {
		assertThat(InvoiceFormat.rupees(new BigDecimal("999.00"))).isEqualTo("Rs. 999");
		assertThat(InvoiceFormat.rupees(new BigDecimal("1000.00"))).isEqualTo("Rs. 1,000");
		assertThat(InvoiceFormat.rupees(new BigDecimal("12345.00"))).isEqualTo("Rs. 12,345");
		assertThat(InvoiceFormat.rupees(new BigDecimal("123456.00"))).isEqualTo("Rs. 123,456");
		assertThat(InvoiceFormat.rupees(new BigDecimal("1234567.00"))).isEqualTo("Rs. 1,234,567");
		assertThat(InvoiceFormat.rupees(new BigDecimal("1236317.50"))).isEqualTo("Rs. 1,236,317.50");
	}

	@Test
	void aNegativeAmountUsesTheRealMinusSignAsTheDesignDoes() {
		assertThat(InvoiceFormat.rupees(new BigDecimal("-750.00"))).isEqualTo("− Rs. 750");
		assertThat(InvoiceFormat.MINUS).isEqualTo("−");
	}

	@Test
	void anAmountWithMoreThanTwoDecimalsIsRefusedNotRounded() {
		assertThatThrownBy(() -> InvoiceFormat.rupees(new BigDecimal("1.005"))).isInstanceOf(ArithmeticException.class);
	}

	@Test
	void datesAreWrittenWithTheMonthInLetters() {
		assertThat(InvoiceFormat.day(LocalDate.of(2026, 11, 8))).isEqualTo("08 Nov 2026");
		assertThat(InvoiceFormat.day(LocalDate.of(2027, 1, 31))).isEqualTo("31 Jan 2027");
		assertThat(InvoiceFormat.shortDay(LocalDate.of(2026, 11, 8))).isEqualTo("08 Nov");
		assertThat(InvoiceFormat.shortDay(LocalDate.of(2026, 12, 25))).isEqualTo("25 Dec");
	}

	@Test
	void everyStatusAndMethodHasItsOwnWords() {
		assertThat(InvoiceFormat.statusWord(InvoiceStatus.UNPAID)).isEqualTo("Unpaid");
		assertThat(InvoiceFormat.statusWord(InvoiceStatus.PARTIALLY_PAID)).isEqualTo("Partially paid");
		assertThat(InvoiceFormat.statusWord(InvoiceStatus.PAID)).isEqualTo("Paid");
		assertThat(InvoiceFormat.statusWord(InvoiceStatus.VOID)).isEqualTo("Void");
		assertThat(InvoiceFormat.methodWord(PaymentMethod.CASH)).isEqualTo("cash");
		assertThat(InvoiceFormat.methodWord(PaymentMethod.BANK_TRANSFER)).isEqualTo("bank transfer");
	}

}
