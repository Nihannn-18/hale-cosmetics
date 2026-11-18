package lk.halecosmetics.backend.common;

import java.io.IOException;

import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.util.matcher.RequestMatcher;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import tools.jackson.databind.ObjectMapper;

// Runs before login is even looked at, so a flood of wrong passwords is turned away with 429 and a Retry-After
// header. It counts every attempt by the caller's network address. (Behind a proxy that address is the proxy's
// unless forwarded headers are configured when deploying; see docs/05.)
class RateLimitFilter extends OncePerRequestFilter {

	private static final RequestMatcher LOGIN = PathPatternRequestMatcher.withDefaults()
			.matcher(HttpMethod.POST, "/api/v1/auth/login");
	private static final RequestMatcher REGISTER = PathPatternRequestMatcher.withDefaults()
			.matcher(HttpMethod.POST, "/api/v1/auth/register");
	private static final RequestMatcher ORDER = PathPatternRequestMatcher.withDefaults()
			.matcher(HttpMethod.POST, "/api/v1/orders");
	private static final RequestMatcher LOOKUP = PathPatternRequestMatcher.withDefaults()
			.matcher(HttpMethod.GET, "/api/v1/orders/*");
	// Looking a booking up is the same kind of guess as looking an order up, so both share the one allowance.
	private static final RequestMatcher BOOKING_LOOKUP = PathPatternRequestMatcher.withDefaults()
			.matcher(HttpMethod.GET, "/api/v1/appointments/*");
	private static final RequestMatcher BOOKING = new OrRequestMatcher(
			PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, "/api/v1/appointments/consultation"),
			PathPatternRequestMatcher.withDefaults().matcher(HttpMethod.POST, "/api/v1/appointments/treatment"));
	private static final RequestMatcher QUOTE = PathPatternRequestMatcher.withDefaults()
			.matcher(HttpMethod.POST, "/api/v1/orders/quote");

	private final RateLimiter limiter;
	private final ObjectMapper objectMapper;

	RateLimitFilter(RateLimiter limiter, ObjectMapper objectMapper) {
		this.limiter = limiter;
		this.objectMapper = objectMapper;
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		RateRule rule = ruleFor(request);
		if (rule != null) {
			RateLimiter.Verdict verdict = limiter.check(rule, request.getRemoteAddr());
			if (!verdict.allowed()) {
				response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
				response.setHeader("Retry-After", String.valueOf(verdict.retryAfterSeconds()));
				response.setContentType(MediaType.APPLICATION_JSON_VALUE);
				objectMapper.writeValue(response.getOutputStream(),
						ApiError.of("RATE_LIMITED", "Too many attempts. Please wait a little and try again."));
				return;
			}
		}
		chain.doFilter(request, response);
	}

	private RateRule ruleFor(HttpServletRequest request) {
		if (LOGIN.matches(request)) {
			return RateRule.LOGIN;
		}
		if (REGISTER.matches(request)) {
			return RateRule.REGISTER;
		}
		if (ORDER.matches(request)) {
			return RateRule.ORDER;
		}
		if (LOOKUP.matches(request) || BOOKING_LOOKUP.matches(request)) {
			return RateRule.LOOKUP;
		}
		if (BOOKING.matches(request)) {
			return RateRule.BOOKING;
		}
		return QUOTE.matches(request) ? RateRule.QUOTE : null;
	}

}
