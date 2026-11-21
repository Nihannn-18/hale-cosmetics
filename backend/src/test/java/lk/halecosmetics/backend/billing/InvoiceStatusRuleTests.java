package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

// Rule R4 in one place: the status of a live invoice follows from what has been paid, and from nothing else. Plain unit tests,
// no database.
class InvoiceStatusRuleTests {

	private static InvoiceStatus status(String total, String paid) {
		return Invoice.statusFor(new BigDecimal(total), new BigDecimal(paid));
	}

	@Test
	void nothingPaidIsUnpaid() {
		assertThat(status("2000.00", "0.00")).isEqualTo(InvoiceStatus.UNPAID);
		assertThat(status("0.01", "0")).isEqualTo(InvoiceStatus.UNPAID);
	}

	@Test
	void somethingButNotAllPaidIsPartiallyPaid() {
		assertThat(status("2000.00", "0.01")).isEqualTo(InvoiceStatus.PARTIALLY_PAID);
		assertThat(status("2000.00", "1000.00")).isEqualTo(InvoiceStatus.PARTIALLY_PAID);
		assertThat(status("2000.00", "1999.99")).isEqualTo(InvoiceStatus.PARTIALLY_PAID);
	}

	@Test
	void everythingPaidIsPaidWhateverTheDecimals() {
		assertThat(status("2000.00", "2000.00")).isEqualTo(InvoiceStatus.PAID);
		assertThat(status("2000.00", "2000")).isEqualTo(InvoiceStatus.PAID);
		assertThat(status("0.01", "0.01")).isEqualTo(InvoiceStatus.PAID);
	}

	@Test
	void moreThanTheTotalPaidIsNeverAStatusItIsABug() {
		assertThatThrownBy(() -> status("2000.00", "2000.01")).isInstanceOf(IllegalStateException.class);
		assertThatThrownBy(() -> status("2000.00", "-0.01")).isInstanceOf(IllegalStateException.class);
	}
}
