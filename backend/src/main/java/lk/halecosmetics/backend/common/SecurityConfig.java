package lk.halecosmetics.backend.common;

import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SecurityConfig {

	// CSRF protection is left on (the default). Phase 2 adds the cookie token with login.
	@Bean
	SecurityFilterChain securityFilterChain(HttpSecurity http, JsonAuthenticationEntryPoint entryPoint)
			throws Exception {
		http
				.authorizeHttpRequests(auth -> auth
						.requestMatchers(EndpointRequest.to("health")).permitAll()
						.requestMatchers(HttpMethod.GET, "/api/v1/products", "/api/v1/products/*",
								"/api/v1/categories", "/api/v1/services", "/api/v1/services/*")
						.permitAll()
						.anyRequest().authenticated())
				.formLogin(AbstractHttpConfigurer::disable)
				.httpBasic(AbstractHttpConfigurer::disable)
				.logout(AbstractHttpConfigurer::disable)
				.sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
				.exceptionHandling(handling -> handling.authenticationEntryPoint(entryPoint));
		return http.build();
	}

}
