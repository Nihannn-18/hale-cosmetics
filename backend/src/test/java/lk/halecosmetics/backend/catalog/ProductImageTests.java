package lk.halecosmetics.backend.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// Product photos: only real JPG, PNG and WebP files up to 5 MB, with alt text, stored under a name the server
// makes up. The type is read from the file's own first bytes, never trusted from the name or the Content-Type the
// browser claims, because both are chosen by whoever sends the request.
class ProductImageTests extends AdminCatalogueTestBase {

	private static Path storage;

	@BeforeAll
	static void aFolderForThePhotos() throws Exception {
		storage = Files.createTempDirectory("hale-images-test");
	}

	@DynamicPropertySource
	static void useTheTestFolder(DynamicPropertyRegistry registry) throws Exception {
		if (storage == null) {
			storage = Files.createTempDirectory("hale-images-test");
		}
		registry.add("hale.images.directory", () -> storage.toString());
	}

	private static final byte[] PNG = Base64.getDecoder().decode(
			"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==");
	private static final byte[] JPEG = { (byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 16, 'J', 'F', 'I', 'F', 0, 1 };
	private static final byte[] WEBP = { 'R', 'I', 'F', 'F', 12, 0, 0, 0, 'W', 'E', 'B', 'P', 'V', 'P', '8', ' ' };

	private Reply upload(long productId, String alt, String fileName, String claimedType, byte[] bytes) throws Exception {
		Map<String, String> fields = alt == null ? Map.of() : Map.of("alt", alt);
		return http.postMultipart("/api/v1/admin/products/" + productId + "/image", fields, "file", fileName, claimedType,
				bytes, owner.headers());
	}

	private long filesInStorage() throws Exception {
		try (Stream<Path> files = Files.walk(storage)) {
			return files.filter(Files::isRegularFile).count();
		}
	}

	private static String pathOf(String imageUrl) {
		return imageUrl.substring(imageUrl.indexOf("/media/"));
	}

	@Test
	void storesAPngAndServesItToAnyoneWithTheRightType() throws Exception {
		long id = createProduct("Zz Test Photo", Map.of());

		Reply reply = upload(id, "A white jar on a sand plinth", "jar.png", "image/png", PNG);

		assertThat(reply.status()).isEqualTo(200);
		JsonNode result = body(reply);
		assertThat(result.get("imageAlt").asString()).isEqualTo("A white jar on a sand plinth");
		String url = result.get("imageUrl").asString();
		assertThat(url).startsWith("http://localhost:8080/media/products/").endsWith(".png");

		HttpResponse<byte[]> served = http.getBytes(pathOf(url));
		assertThat(served.statusCode()).isEqualTo(200);
		assertThat(served.body()).isEqualTo(PNG);
		assertThat(served.headers().firstValue("Content-Type")).hasValue("image/png");
	}

	@Test
	void theProductCarriesTheNewPhotoAndItsAltTextEverywhere() throws Exception {
		long id = createProduct("Zz Test Shown", Map.of());
		String url = body(upload(id, "The amber bottle", "x.png", "image/png", PNG)).get("imageUrl").asString();

		JsonNode ownerView = body(adminGet("/api/v1/admin/products/" + id));
		JsonNode shopView = body(http.get("/api/v1/products/" + id));

		for (JsonNode view : List.of(ownerView, shopView)) {
			assertThat(view.get("imageUrl").asString()).isEqualTo(url);
			assertThat(view.get("imageAlt").asString()).isEqualTo("The amber bottle");
		}
	}

	@Test
	void jpegAndWebpAreAcceptedToo() throws Exception {
		long id = createProduct("Zz Test Types", Map.of());

		assertThat(body(upload(id, "alt", "a.jpg", "image/jpeg", JPEG)).get("imageUrl").asString()).endsWith(".jpg");
		assertThat(body(upload(id, "alt", "a.webp", "image/webp", WEBP)).get("imageUrl").asString()).endsWith(".webp");
	}

	@Test
	void theTypeComesFromTheBytesNotFromTheNameOrTheClaimedContentType() throws Exception {
		long id = createProduct("Zz Test Honest", Map.of());

		// A PNG sent as "photo.jpg" claiming to be a JPEG is stored as the PNG it really is.
		String url = body(upload(id, "alt", "photo.jpg", "image/jpeg", PNG)).get("imageUrl").asString();

		assertThat(url).endsWith(".png");
	}

	@Test
	void refusesAFileThatIsNotAnImageEvenWhenItClaimsToBeOne() throws Exception {
		long id = createProduct("Zz Test Fake", Map.of());
		long before = filesInStorage();

		for (byte[] notAnImage : List.of("just some text".getBytes(StandardCharsets.UTF_8),
				"<svg xmlns=\"http://www.w3.org/2000/svg\"><script>alert(1)</script></svg>".getBytes(StandardCharsets.UTF_8),
				"GIF89a....".getBytes(StandardCharsets.UTF_8), "<?php echo 1;".getBytes(StandardCharsets.UTF_8))) {
			Reply reply = upload(id, "alt", "evil.png", "image/png", notAnImage);

			assertThat(reply.status()).isEqualTo(400);
			assertThat(names(body(reply).get("fieldErrors"))).contains("file");
		}
		assertThat(filesInStorage()).isEqualTo(before);
	}

	@Test
	void refusesAnEmptyFile() throws Exception {
		long id = createProduct("Zz Test Empty", Map.of());

		Reply reply = upload(id, "alt", "empty.png", "image/png", new byte[0]);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(names(body(reply).get("fieldErrors"))).contains("file").contains("Choose an image file.");
	}

	@Test
	void refusesAFileOverFiveMegabytesAndStoresNothing() throws Exception {
		long id = createProduct("Zz Test Big", Map.of());
		long before = filesInStorage();
		byte[] big = new byte[5 * 1024 * 1024 + 1];
		System.arraycopy(PNG, 0, big, 0, PNG.length);

		Reply reply = upload(id, "alt", "big.png", "image/png", big);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(body(reply).get("code").asString()).isEqualTo("VALIDATION_FAILED");
		assertThat(names(body(reply).get("fieldErrors"))).contains("file");
		assertThat(filesInStorage()).isEqualTo(before);
	}

	@Test
	void aFileOfExactlyFiveMegabytesIsAccepted() throws Exception {
		long id = createProduct("Zz Test Limit", Map.of());
		byte[] exactly = new byte[5 * 1024 * 1024];
		System.arraycopy(PNG, 0, exactly, 0, PNG.length);

		assertThat(upload(id, "alt", "limit.png", "image/png", exactly).status()).isEqualTo(200);
	}

	@Test
	void altTextIsRequired() throws Exception {
		long id = createProduct("Zz Test Alt", Map.of());
		long before = filesInStorage();

		for (String alt : new String[] { null, "", "   ", "x".repeat(201) }) {
			Reply reply = upload(id, alt, "a.png", "image/png", PNG);

			assertThat(reply.status()).isEqualTo(400);
			assertThat(names(body(reply).get("fieldErrors"))).contains("alt");
		}
		assertThat(filesInStorage()).isEqualTo(before);
	}

	@Test
	void aMissingFileIsRefusedOnTheFileField() throws Exception {
		long id = createProduct("Zz Test No File", Map.of());

		Reply reply = upload(id, "alt", "a.png", "image/png", null);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(names(body(reply).get("fieldErrors"))).contains("file");
	}

	@Test
	void anUnknownProductIs404AndStoresNothing() throws Exception {
		long before = filesInStorage();

		Reply reply = upload(999999, "alt", "a.png", "image/png", PNG);

		assertThat(reply.status()).isEqualTo(404);
		assertThat(filesInStorage()).isEqualTo(before);
	}

	@Test
	void theUploadedFileNameIsNeverUsed() throws Exception {
		long id = createProduct("Zz Test Name", Map.of());

		String url = body(upload(id, "alt", "../../etc/evil name.png", "image/png", PNG)).get("imageUrl").asString();

		assertThat(url).doesNotContain("evil").doesNotContain("..").doesNotContain(" ");
		assertThat(url).matches("http://localhost:8080/media/products/[0-9a-f-]{36}\\.png");
		try (Stream<Path> files = Files.walk(storage)) {
			assertThat(files.filter(Files::isRegularFile).map(file -> file.getFileName().toString()))
					.noneMatch(name -> name.contains("evil"));
		}
	}

	@Test
	void replacingAPhotoRemovesTheOldFile() throws Exception {
		long id = createProduct("Zz Test Replace", Map.of());
		String first = body(upload(id, "first", "a.png", "image/png", PNG)).get("imageUrl").asString();
		long afterFirst = filesInStorage();

		String second = body(upload(id, "second", "b.jpg", "image/jpeg", JPEG)).get("imageUrl").asString();

		assertThat(second).isNotEqualTo(first);
		assertThat(filesInStorage()).isEqualTo(afterFirst);
		assertThat(http.getBytes(pathOf(first)).statusCode()).isEqualTo(404);
		assertThat(http.getBytes(pathOf(second)).statusCode()).isEqualTo(200);
		assertThat(body(adminGet("/api/v1/admin/products/" + id)).get("imageAlt").asString()).isEqualTo("second");
	}

	@Test
	void theMediaFolderIsReadOnlyAndCannotBeWalkedOutOf() throws Exception {
		for (String path : List.of("/media/products/../../application.properties", "/media/..%2f..%2fapplication.properties",
				"/media/%2e%2e/%2e%2e/application.properties", "/media/products/..%5c..%5capplication.properties")) {
			HttpResponse<byte[]> reply = http.getBytes(path);

			assertThat(reply.statusCode()).as(path).isNotEqualTo(200);
			assertThat(new String(reply.body(), StandardCharsets.UTF_8)).as(path).doesNotContain("hale.images");
		}
		assertThat(http.post("/media/products/x.png", "{}").status()).isIn(401, 403, 405);
		assertThat(http.getBytes("/media/products/does-not-exist.png").statusCode()).isEqualTo(404);
	}

}
