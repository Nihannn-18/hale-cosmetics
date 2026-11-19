package lk.halecosmetics.backend.common;

import java.math.BigDecimal;
import java.util.List;

import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.utils.SpringDocUtils;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.StringSchema;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;

// What the OpenAPI description (GET /v3/api-docs) says about the API as a whole. springdoc writes the endpoints and the shapes of
// requests and answers from the controllers and DTOs, so they cannot drift from the code; this adds what code alone cannot say:
// the title, who may call what, how the login works and how money is written.
@Configuration
public class OpenApiConfig {

	static final String LOGIN_COOKIE = "cookieAuth";

	static {
		// Money is sent as a string with its two decimals ("2000.00", see JsonConfig) so JavaScript never rounds it. springdoc reads
		// the Java type, not that setting, and would call a BigDecimal a number, so it is told the truth here.
		SpringDocUtils.getConfig().replaceWithSchema(BigDecimal.class,
				new StringSchema().description("Money in LKR, as text with two decimals").example("2000.00").pattern("^-?\\d+\\.\\d{2}$"));
	}

	@Bean
	OpenAPI haleOpenApi() {
		return new OpenAPI()
				.info(new Info()
						.title("HALE Cosmetics API")
						.version("v1")
						.description("""
								The API behind the HALE Cosmetics website and owner dashboard. Every endpoint is under /api/v1 and answers JSON. \
								Every failure has one shape: { code, message, fieldErrors[] }.

								Who may call what: the catalogue, the business details, placing an order, asking for a consultation and the guest \
								look-ups are public. /api/v1/me/** and treatment requests need a logged-in CUSTOMER. /api/v1/admin/** needs the OWNER.

								The login is an httpOnly cookie set by POST /api/v1/auth/login. Every write (POST, PUT, PATCH, DELETE) must also send the \
								X-XSRF-TOKEN header, copied from the XSRF-TOKEN cookie the API sets on any first request.

								Money is text with two decimals in LKR ("2000.00"). Times are UTC instants; the business works in Asia/Colombo."""))
				.components(new Components().addSecuritySchemes(LOGIN_COOKIE, new SecurityScheme()
						.type(SecurityScheme.Type.APIKEY)
						.in(SecurityScheme.In.COOKIE)
						.name("hale_session")
						.description("The login cookie from POST /api/v1/auth/login (httpOnly). The browser sends it on its own.")));
	}

	// The endpoints that need a login say so: the owner's, the customer's own, and the two that are not under those prefixes.
	@Bean
	OpenApiCustomizer loginRequiredWhereTheApiRequiresIt() {
		List<String> loginPaths = List.of("/api/v1/appointments/treatment", "/api/v1/auth/me");
		return openApi -> openApi.getPaths().forEach((path, item) -> {
			if (path.startsWith("/api/v1/admin/") || path.startsWith("/api/v1/me/") || loginPaths.contains(path)) {
				item.readOperations().forEach(operation -> operation.addSecurityItem(new SecurityRequirement().addList(LOGIN_COOKIE)));
			}
		});
	}

}
