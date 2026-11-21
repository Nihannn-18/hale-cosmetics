package lk.halecosmetics.backend.catalog;

// Small helpers for text that comes from a form.
final class Text {

	private Text() {
	}

	static String trimmed(String value) {
		return value == null ? null : value.trim();
	}

	static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

}
