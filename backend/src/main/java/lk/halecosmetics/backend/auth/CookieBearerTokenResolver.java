package lk.halecosmetics.backend.auth;

import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;

// Tells Spring Security where the login token is: in the cookie, not in an Authorization header. A token that is
// expired, tampered with or signed with another key is treated as no token at all. Without this, Spring would
// answer 401 even on public pages such as the shop whenever a browser still holds an old cookie.
@Component
class CookieBearerTokenResolver implements BearerTokenResolver {

	private final JwtDecoder decoder;

	CookieBearerTokenResolver(JwtDecoder decoder) {
		this.decoder = decoder;
	}

	@Override
	public String resolve(HttpServletRequest request) {
		if (request.getCookies() == null) {
			return null;
		}
		for (Cookie cookie : request.getCookies()) {
			if (SessionCookies.NAME.equals(cookie.getName())) {
				return usableOrNull(cookie.getValue());
			}
		}
		return null;
	}

	private String usableOrNull(String token) {
		try {
			decoder.decode(token);
			return token;
		}
		catch (JwtException exception) {
			return null;
		}
	}

}
