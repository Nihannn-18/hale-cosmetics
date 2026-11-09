package lk.halecosmetics.backend.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class LocalImageStorageTests {

	private static final String BASE = "http://localhost:8080/media";

	@TempDir
	Path folder;

	private Path photos;
	private LocalImageStorage storage;

	@BeforeEach
	void storageInsideASubfolder() {
		photos = folder.resolve("photos");
		storage = new LocalImageStorage(new ImageProperties(photos.toString(), BASE + "/"));
	}

	@Test
	void savesUnderAGeneratedNameAndAnswersWithThePublicAddress() throws Exception {
		String url = storage.store(new byte[] { 1, 2, 3 }, "png");

		assertThat(url).matches("http://localhost:8080/media/products/[0-9a-f-]{36}\\.png");
		assertThat(Files.readAllBytes(photos.resolve(url.substring(BASE.length() + 1)))).containsExactly(1, 2, 3);
	}

	@Test
	void everyPhotoGetsItsOwnName() {
		assertThat(storage.store(new byte[] { 1 }, "png")).isNotEqualTo(storage.store(new byte[] { 1 }, "png"));
	}

	@Test
	void deletesAPhotoItMade() {
		String url = storage.store(new byte[] { 1 }, "jpg");

		storage.delete(url);

		assertThat(Files.exists(photos.resolve(url.substring(BASE.length() + 1)))).isFalse();
	}

	@Test
	void neverDeletesAFileOutsideItsFolderWhateverTheAddressSays() throws Exception {
		Path outside = Files.writeString(folder.resolve("outside.txt"), "keep me");

		storage.delete(BASE + "/../outside.txt");
		storage.delete(BASE + "/products/../../outside.txt");

		assertThat(outside).exists();
	}

	@Test
	void ignoresAddressesThatAreNotItsOwnAndNothing() {
		storage.delete("https://elsewhere.example/media/products/x.png");
		storage.delete(null);
		storage.delete("");
	}

}
