package lk.halecosmetics.backend.common;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Set;

import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.InvalidCsrfTokenException;
import org.springframework.security.web.csrf.MissingCsrfTokenException;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

// Spring Security's own CsrfFilter skips its check for any request that carries a bearer token: the resource-server
// setup adds that exception by itself, and it asks our cookie reader whether there is one. Our reader finds the token
// in the login cookie, so every request with a valid login cookie skipped the check, which is exactly the kind of
// request CSRF protection is for. This filter runs right after CsrfFilter and does the check for those requests:
// on a POST, PUT, PATCH or DELETE with a valid login cookie, the X-XSRF-TOKEN header must be there and equal the
// XSRF-TOKEN cookie. It asks the same cookie reader as Spring does, so it covers exactly the requests Spring waved
// through; every other request has already been checked by CsrfFilter itself. The answer is the usual JSON 403.
class CsrfEnforcementFilter extends OncePerRequestFilter {

	// The methods that Spring's own CsrfFilter does not check either: they only read.
	private static final Set<String> SAFE_METHODS = Set.of("GET", "HEAD", "OPTIONS", "TRACE");

	private final BearerTokenResolver loginCookie;
	private final CsrfTokenRepository csrfTokens;
	private final AccessDeniedHandler accessDeniedHandler;

	CsrfEnforcementFilter(BearerTokenResolver loginCookie, CsrfTokenRepository csrfTokens,
			AccessDeniedHandler accessDeniedHandler) {
		this.loginCookie = loginCookie;
		this.csrfTokens = csrfTokens;
		this.accessDeniedHandler = accessDeniedHandler;
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		if (SAFE_METHODS.contains(request.getMethod()) || loginCookie.resolve(request) == null) {
			chain.doFilter(request, response);
			return;
		}

		CsrfToken expected = csrfTokens.loadToken(request); // the XSRF-TOKEN cookie, or null if there is none
		if (expected == null) {
			accessDeniedHandler.handle(request, response, new MissingCsrfTokenException(null));
			return;
		}
		String actual = request.getHeader(expected.getHeaderName());
		if (!StringUtils.hasLength(actual)) {
			accessDeniedHandler.handle(request, response, new MissingCsrfTokenException(actual));
			return;
		}
		if (!sameToken(expected.getToken(), actual)) {
			accessDeniedHandler.handle(request, response, new InvalidCsrfTokenException(expected, actual));
			return;
		}
		chain.doFilter(request, response);
	}

	// Compares in constant time, so how long the answer takes does not tell a caller how many characters matched.
	private static boolean sameToken(String expected, String actual) {
		return MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), actual.getBytes(StandardCharsets.UTF_8));
	}

}
