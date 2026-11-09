package lk.halecosmetics.backend.catalog;

import org.springframework.boot.context.properties.ConfigurationProperties;

// Settings under "hale.images": the folder the photos are saved in (git-ignored) and the public address they are
// served from (the /media path of this backend). Deployed, these point at real storage.
@ConfigurationProperties("hale.images")
public record ImageProperties(String directory, String publicBaseUrl) {

	public ImageProperties {
		publicBaseUrl = publicBaseUrl.endsWith("/") ? publicBaseUrl.substring(0, publicBaseUrl.length() - 1) : publicBaseUrl;
	}

}
