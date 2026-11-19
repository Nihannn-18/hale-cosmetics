package lk.halecosmetics.backend.billing;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

// GET /business: the business details the owner has confirmed, for the public site (public, read-only). There is nothing to decide
// here, so the controller reads the settings and hands back the DTO; there is no service in between.
@RestController
@RequestMapping("/api/v1")
public class BusinessController {

	private final BusinessProperties business;

	public BusinessController(BusinessProperties business) {
		this.business = business;
	}

	@GetMapping("/business")
	BusinessResponse business() {
		return BusinessResponse.from(business);
	}

}
