package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

// How an invoice writes money and dates, in the words the website uses: "Rs. 2,000" (cents only when there are any), "08 Nov 2026".
final class InvoiceFormat {

	private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);
	private static final DateTimeFormatter SHORT_DAY = DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH);

	// The real minus sign, as the design writes a discount.
	static final String MINUS = "−";

	private InvoiceFormat() {
	}

	// "2000.00" is "Rs. 2,000" and "1750.50" is "Rs. 1,750.50". Works on the digits, so nothing is rounded.
	static String rupees(BigDecimal amount) {
		String plain = amount.setScale(2, java.math.RoundingMode.UNNECESSARY).abs().toPlainString();
		String whole = plain.substring(0, plain.indexOf('.')).replaceAll("\\B(?=(\\d{3})+(?!\\d))", ",");
		String cents = plain.substring(plain.indexOf('.') + 1);
		String text = "Rs. " + whole + (cents.equals("00") ? "" : "." + cents);
		return amount.signum() < 0 ? MINUS + " " + text : text;
	}

	static String day(LocalDate date) {
		return date.format(DAY);
	}

	static String shortDay(LocalDate date) {
		return date.format(SHORT_DAY);
	}

	static String statusWord(InvoiceStatus status) {
		return switch (status) {
			case UNPAID -> "Unpaid";
			case PARTIALLY_PAID -> "Partially paid";
			case PAID -> "Paid";
			case VOID -> "Void";
		};
	}

	static String methodWord(PaymentMethod method) {
		return method == PaymentMethod.CASH ? "cash" : "bank transfer";
	}

}
