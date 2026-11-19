package lk.halecosmetics.backend.common;

import java.util.Locale;

// What an owner's search box needs to turn typed text into a query: a pattern for LIKE that matches the text wherever it
// appears, and, when the text looks like a phone number, the digits to look for in the phones stored as 94771234567.
public final class SearchText {

	// The character that makes the next % or _ an ordinary character in a LIKE pattern.
	public static final char LIKE_ESCAPE = '\\';

	private SearchText() {
	}

	// "nuka" matches "Dinuka" in any case. % and _ typed by the owner match themselves instead of meaning "anything".
	public static String likePattern(String text) {
		return "%" + text.toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
	}

	// Phones are stored as 94771234567. A person types 0771234567, 077 123 4567 or +94 77 123 4567, or a piece of one. Only text
	// that is nothing but digits (after spaces, dashes, dots, brackets and a leading + are dropped) counts as a phone, so
	// "HC-0001" is not searched as one. A leading 0 is the local form of the country code and is dropped. Null when it is not a phone.
	public static String phoneFragment(String text) {
		String typed = text.trim();
		if (typed.startsWith("+")) {
			typed = typed.substring(1);
		}
		String digits = typed.replaceAll("[\\s().-]", "");
		if (!digits.matches("\\d{3,}")) {
			return null;
		}
		return digits.startsWith("0") ? digits.substring(1) : digits;
	}

}
