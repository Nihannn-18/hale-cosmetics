package lk.halecosmetics.backend.auth;

import java.time.Duration;

import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

// The login cookie. httpOnly means page scripts cannot read it, SameSite=Strict means the browser only sends it
// from our own site, and Secure means only over HTTPS (switch off for local http with COOKIE_SECURE=false).
@Component
public class SessionCookies {

	public static final String NAME = "hale_session";

	private final AuthProperties properties;

	public SessionCookies(AuthProperties properties) {
		this.properties = properties;
	}

	public ResponseCookie create(String token, Duration lifetime) {
		return base(token).maxAge(lifetime).build();
	}

	// Same name and attributes with no value and no lifetime: the browser deletes the cookie.
	public ResponseCookie clear() {
		return base("").maxAge(Duration.ZERO).build();
	}

	private ResponseCookie.ResponseCookieBuilder base(String value) {
		ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(NAME, value)
				.httpOnly(true)
				.secure(properties.cookieSecure())
				.sameSite("Strict")
				.path("/");
		if (properties.cookieDomain() != null) {
			builder.domain(properties.cookieDomain());
		}
		return builder;
	}

}
