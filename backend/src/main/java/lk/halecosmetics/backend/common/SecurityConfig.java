package lk.halecosmetics.backend.common;

import java.util.List;

import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.oauth2.server.resource.web.BearerTokenResolver;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import lk.halecosmetics.backend.auth.AuthProperties;
import tools.jackson.databind.ObjectMapper;

@Configuration
@EnableConfigurationProperties(RateLimitProperties.class)
public class SecurityConfig {

	// The one filter chain: who may call what. Login is a JWT in an httpOnly cookie, so a request is logged in when
	// the cookie holds a valid token, and every state-changing request must also carry the CSRF header.
	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, JsonAuthenticationEntryPoint entryPoint,
			JsonAccessDeniedHandler accessDeniedHandler, BearerTokenResolver tokenResolver,
			AuthProperties properties, RateLimiter rateLimiter, ObjectMapper objectMapper) throws Exception {
		CookieCsrfTokenRepository csrfTokens = CookieCsrfTokenRepository.withHttpOnlyFalse();
		csrfTokens.setCookieCustomizer(cookie -> {
			cookie.secure(properties.cookieSecure()).sameSite("Strict");
			if (properties.cookieDomain() != null) {
				cookie.domain(properties.cookieDomain());
			}
		});

		http
				.cors(Customizer.withDefaults())
				.csrf(csrf -> csrf
						.csrfTokenRepository(csrfTokens)
						// The plain handler accepts the cookie's value as it is, which is what the website sends back.
						.csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
				.addFilterBefore(new RateLimitFilter(rateLimiter, objectMapper), CsrfFilter.class)
				.addFilterAfter(new CsrfCookieFilter(), CsrfFilter.class)
				// Spring's CsrfFilter skips every request that has a valid login cookie (see the filter), so this one
				// checks those. It sits after CsrfCookieFilter so that its 403 also hands out a fresh CSRF cookie.
				.addFilterAfter(new CsrfEnforcementFilter(tokenResolver, csrfTokens, accessDeniedHandler),
						CsrfCookieFilter.class)
				.authorizeHttpRequests(auth -> auth
						.requestMatchers(EndpointRequest.to("health")).permitAll()
						.requestMatchers(HttpMethod.GET, "/api/v1/products", "/api/v1/products/*",
								"/api/v1/categories", "/api/v1/services", "/api/v1/services/*", "/api/v1/business")
						.permitAll()
						.requestMatchers(HttpMethod.GET, "/media/**").permitAll()
						// The API description and its Swagger page. They only exist when OPENAPI_ENABLED=true; when it is off these
						// addresses answer 404 like any other unknown page.
						.requestMatchers(HttpMethod.GET, "/v3/api-docs", "/v3/api-docs/**", "/swagger-ui.html", "/swagger-ui/**").permitAll()
						.requestMatchers(HttpMethod.POST, "/api/v1/auth/login", "/api/v1/auth/register",
								"/api/v1/auth/logout")
						.permitAll()
						.requestMatchers(HttpMethod.POST, "/api/v1/orders", "/api/v1/orders/quote").permitAll()
						.requestMatchers(HttpMethod.GET, "/api/v1/orders/*").permitAll()
						.requestMatchers(HttpMethod.POST, "/api/v1/appointments/consultation").permitAll()
						.requestMatchers(HttpMethod.GET, "/api/v1/appointments/*").permitAll()
						.requestMatchers(HttpMethod.POST, "/api/v1/appointments/treatment").hasRole("CUSTOMER")
						.requestMatchers("/api/v1/admin/**").hasRole("OWNER")
						.requestMatchers("/api/v1/me/**").hasRole("CUSTOMER")
						.anyRequest().authenticated())
				.oauth2ResourceServer(resourceServer -> resourceServer
						.bearerTokenResolver(tokenResolver)
						.jwt(jwt -> jwt.jwtAuthenticationConverter(roleConverter()))
						.authenticationEntryPoint(entryPoint)
						.accessDeniedHandler(accessDeniedHandler))
				.formLogin(AbstractHttpConfigurer::disable)
				.httpBasic(AbstractHttpConfigurer::disable)
				.logout(AbstractHttpConfigurer::disable)
				.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.exceptionHandling(handling -> handling
						.authenticationEntryPoint(entryPoint)
						.accessDeniedHandler(accessDeniedHandler));
		return http.build();
	}

	// The token's "role" claim (OWNER or CUSTOMER) becomes the authority ROLE_OWNER or ROLE_CUSTOMER,
	// which is what hasRole("OWNER") checks.
	private JwtAuthenticationConverter roleConverter() {
		JwtGrantedAuthoritiesConverter authorities = new JwtGrantedAuthoritiesConverter();
		authorities.setAuthoritiesClaimName("role");
		authorities.setAuthorityPrefix("ROLE_");
		JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
		converter.setJwtGrantedAuthoritiesConverter(authorities);
		return converter;
	}

	// Only our own website may call the API from a browser, and only with credentials (the cookie).
	@Bean
	CorsConfigurationSource corsConfigurationSource(AuthProperties properties) {
		CorsConfiguration cors = new CorsConfiguration();
		cors.setAllowedOrigins(List.of(properties.siteOrigin()));
		cors.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE"));
		cors.setAllowedHeaders(List.of("Content-Type", "Accept", "X-XSRF-TOKEN"));
		cors.setAllowCredentials(true);
		cors.setMaxAge(3600L);
		UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
		source.registerCorsConfiguration("/api/**", cors);
		return source;
	}

}
