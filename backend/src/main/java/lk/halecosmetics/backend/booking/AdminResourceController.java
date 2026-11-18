package lk.halecosmetics.backend.booking;

import java.util.List;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// The people and rooms an appointment can be confirmed on. Everything under /api/v1/admin/** needs the OWNER role (see
// SecurityConfig). Only the active ones are listed, because only an active resource can be chosen (see AdminAppointmentService).
@RestController
@RequestMapping("/api/v1/admin")
class AdminResourceController {

	private final ResourceService resources;

	AdminResourceController(ResourceService resources) {
		this.resources = resources;
	}

	@GetMapping("/resources")
	List<ResourceResponse> list() {
		return resources.listActive();
	}

}
