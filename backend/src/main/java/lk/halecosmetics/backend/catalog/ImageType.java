package lk.halecosmetics.backend.catalog;

import java.util.Optional;

// The photo formats the shop accepts. detect() reads the file's own first bytes (its "magic number"), because the
// file name and the Content-Type are chosen by whoever sends the request and prove nothing. SVG is left out on
// purpose: it can carry scripts.
public enum ImageType {

	JPEG("jpg"), PNG("png"), WEBP("webp");

	private final String extension;

	ImageType(String extension) {
		this.extension = extension;
	}

	public String extension() {
		return extension;
	}

	public static Optional<ImageType> detect(byte[] bytes) {
		if (startsWith(bytes, 0xFF, 0xD8, 0xFF)) {
			return Optional.of(JPEG);
		}
		if (startsWith(bytes, 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A)) {
			return Optional.of(PNG);
		}
		// WebP is a RIFF container: "RIFF", four size bytes, then "WEBP".
		if (startsWith(bytes, 'R', 'I', 'F', 'F') && bytes.length >= 12 && bytes[8] == 'W' && bytes[9] == 'E'
				&& bytes[10] == 'B' && bytes[11] == 'P') {
			return Optional.of(WEBP);
		}
		return Optional.empty();
	}

	private static boolean startsWith(byte[] bytes, int... expected) {
		if (bytes.length < expected.length) {
			return false;
		}
		for (int i = 0; i < expected.length; i++) {
			if ((bytes[i] & 0xFF) != expected[i]) {
				return false;
			}
		}
		return true;
	}

}
