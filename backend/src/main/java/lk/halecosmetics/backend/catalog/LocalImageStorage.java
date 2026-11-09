package lk.halecosmetics.backend.catalog;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardOpenOption;
import java.util.UUID;

import org.springframework.stereotype.Component;

// Photos as files in a folder. Every file is named by the server (a random UUID plus the extension of the type it
// really is), so nothing the sender wrote can end up in a path.
@Component
class LocalImageStorage implements ImageStorage {

	private static final String PRODUCTS = "products";

	private final Path root;
	private final String publicBaseUrl;

	LocalImageStorage(ImageProperties properties) {
		this.root = Path.of(properties.directory()).toAbsolutePath().normalize();
		this.publicBaseUrl = properties.publicBaseUrl();
		try {
			Files.createDirectories(root.resolve(PRODUCTS));
		}
		catch (IOException exception) {
			throw new UncheckedIOException("Could not create the images folder " + root, exception);
		}
	}

	@Override
	public String store(byte[] content, String extension) {
		String name = UUID.randomUUID() + "." + extension;
		try {
			// CREATE_NEW refuses to overwrite: a clash (practically impossible) fails instead of replacing a photo.
			Files.write(root.resolve(PRODUCTS).resolve(name), content, StandardOpenOption.CREATE_NEW);
		}
		catch (IOException exception) {
			throw new UncheckedIOException("Could not save the image", exception);
		}
		return publicBaseUrl + "/" + PRODUCTS + "/" + name;
	}

	@Override
	public void delete(String url) {
		if (url == null || !url.startsWith(publicBaseUrl + "/")) {
			return;
		}
		Path file = root.resolve(url.substring(publicBaseUrl.length() + 1)).normalize();
		if (!file.startsWith(root)) {
			return;
		}
		try {
			Files.deleteIfExists(file);
		}
		catch (IOException exception) {
			// An old photo that cannot be removed is not worth failing the upload for.
		}
	}

}
