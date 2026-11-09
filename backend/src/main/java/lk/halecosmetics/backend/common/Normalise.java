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

}
