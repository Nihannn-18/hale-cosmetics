package lk.halecosmetics.backend;

import java.util.Map;
import java.util.UUID;

import org.springframework.security.crypto.password.PasswordEncoder;

import lk.halecosmetics.backend.TestHttp.Reply;
import lk.halecosmetics.backend.auth.Role;
import lk.halecosmetics.backend.auth.User;
import lk.halecosmetics.backend.auth.UserRepository;
import tools.jackson.databind.ObjectMapper;

// Logs a test user in over real HTTP and hands back the headers a browser would send afterwards.
public final class TestSessions {

	public static final String PASSWORD = "correct-horse-battery";

	// The login cookie, plus the CSRF token as cookie and header. headers() is ready to pass to TestHttp.
	public record Session(String loginCookie, String csrfToken) {

		public String[] headers() {
			return new String[] { "Cookie", TestHttp.cookieHeader(csrfToken, loginCookie), "X-XSRF-TOKEN", csrfToken };
		}

	}

	private TestSessions() {
	}

	public static Session loginAs(Role role, UserRepository users, PasswordEncoder encoder, TestHttp http,
			ObjectMapper json) throws Exception {
		User user = users.save(new User(role.name().toLowerCase() + "-" + UUID.randomUUID() + "@example.test",
				encoder.encode(PASSWORD), role));
		String csrf = http.get("/api/v1/auth/me").cookieValue("XSRF-TOKEN");
		Reply reply = http.post("/api/v1/auth/login",
				json.writeValueAsString(Map.of("email", user.getEmail(), "password", PASSWORD)), "Cookie",
				TestHttp.cookieHeader(csrf, null), "X-XSRF-TOKEN", csrf);
		return new Session(reply.cookieValue("hale_session"), csrf);
	}

}
