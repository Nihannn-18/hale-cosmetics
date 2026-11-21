package lk.halecosmetics.backend.common;

import java.util.Locale;

// One place for cleaning up what people type, so the same person always matches the same record.
public final class Normalise {

	private Normalise() {
	}

	// Trimmed and lowercased. Emails are compared this way everywhere (the database index is on lower(email)).
	public static String email(String email) {
		return email == null ? null : email.trim().toLowerCase(Locale.ROOT);
	}

	// Digits with the country code, the way every phone is stored: 94771234567. People type 0771234567,
	// 077 123 4567, +94 77 123 4567, 0094..., 94... or 771234567; all of them become the same value.
	// Returns null when it cannot be a Sri Lankan number, so the caller can say so.
	public static String phone(String phone) {
		if (phone == null) {
			return null;
		}
		String typed = phone.trim();
		if (typed.startsWith("+")) {
			typed = typed.substring(1);
		}
		// Spaces, dashes, dots and brackets are fine; any other character is not part of a number.
		String digits = typed.replaceAll("[\\s().-]", "");
		if (!digits.matches("\\d+")) {
			return null;
		}
		if (digits.startsWith("0094")) {
			digits = digits.substring(2);
		}
		if (digits.length() == 11 && digits.startsWith("94")) {
			return digits;
		}
		if (digits.length() == 10 && digits.startsWith("0")) {
			return "94" + digits.substring(1);
		}
		if (digits.length() == 9) {
			return "94" + digits;
		}
		return null;
	}

}
