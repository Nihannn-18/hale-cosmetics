package lk.halecosmetics.backend.auth;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// Stand-ins for the owner and customer areas, which do not exist yet. They let the tests prove that the
// access rules for /api/v1/admin/** and /api/v1/me/** work before the real endpoints are built.
@RestController
@RequestMapping("/api/v1")
class TestEndpoints {

	@GetMapping("/admin/ping")
	String adminPing() {
		return "admin";
	}

	@GetMapping("/me/ping")
	String customerPing() {
		return "customer";
	}

}
