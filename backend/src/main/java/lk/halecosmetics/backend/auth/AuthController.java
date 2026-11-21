package lk.halecosmetics.backend.auth;

import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;

// Thin on purpose: it reads the request, asks AuthService, and sets or clears the cookie.
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

	private final AuthService authService;
	private final SessionCookies cookies;

	public AuthController(AuthService authService, SessionCookies cookies) {
		this.authService = authService;
		this.cookies = cookies;
	}

	@PostMapping("/login")
	ResponseEntity<SessionResponse> login(@Valid @RequestBody LoginRequest request) {
		AuthService.LoginResult result = authService.login(request.email(), request.password());
		return ResponseEntity.ok()
				.header(HttpHeaders.SET_COOKIE, cookies.create(result.token(), result.lifetime()).toString())
				.body(result.session());
	}

	// A new customer account. They are logged in straight away, so the website needs no second step.
	@PostMapping("/register")
	ResponseEntity<SessionResponse> register(@Valid @RequestBody RegisterRequest request) {
		AuthService.LoginResult result = authService.register(request.fullName(), request.email(), request.phone(),
				request.password());
		return ResponseEntity.status(HttpStatus.CREATED)
				.header(HttpHeaders.SET_COOKIE, cookies.create(result.token(), result.lifetime()).toString())
				.body(result.session());
	}

	@PostMapping("/logout")
	ResponseEntity<Void> logout() {
		return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookies.clear().toString()).build();
	}

	// @AuthenticationPrincipal hands over the verified token that Spring Security built from the cookie.
	@GetMapping("/me")
	SessionResponse me(@AuthenticationPrincipal Jwt token) {
		return authService.currentSession(Long.valueOf(token.getSubject()));
	}

}
