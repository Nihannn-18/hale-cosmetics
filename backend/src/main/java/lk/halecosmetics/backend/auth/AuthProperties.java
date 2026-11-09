package lk.halecosmetics.backend.auth;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

// Settings under "hale.auth" in application.properties. The secrets come from environment variables (JWT_SECRET,
// OWNER_EMAIL, OWNER_PASSWORD), locally from the git-ignored .env file. Blank optional values count as not set.
@ConfigurationProperties("hale.auth")
public record AuthProperties(
		String jwtSecret,
		@DefaultValue("2h") Duration ownerSessionLifetime,
		@DefaultValue("7d") Duration customerSessionLifetime,
		@DefaultValue("true") boolean cookieSecure,
		String cookieDomain,
		@DefaultValue("http://localhost:3000") String siteOrigin,
		String ownerEmail,
		String ownerPassword) {

	private static final int MIN_SECRET_LENGTH = 32;

	public AuthProperties {
		if (jwtSecret == null || jwtSecret.trim().length() < MIN_SECRET_LENGTH) {
			throw new IllegalStateException("JWT_SECRET is missing or shorter than " + MIN_SECRET_LENGTH
					+ " characters, so login cannot be signed safely. Run `make setup` to create one in .env, "
					+ "or set the JWT_SECRET environment variable.");
		}
		cookieDomain = blankToNull(cookieDomain);
		ownerEmail = blankToNull(ownerEmail);
		ownerPassword = blankToNull(ownerPassword);
	}

	private static String blankToNull(String value) {
		return value == null || value.isBlank() ? null : value;
	}

}
