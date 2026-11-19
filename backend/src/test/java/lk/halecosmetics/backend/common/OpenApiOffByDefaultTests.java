package lk.halecosmetics.backend.common;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import lk.halecosmetics.backend.PostgresContainer;

// A deployed site does not publish its API description: it is only there when OPENAPI_ENABLED=true (development and staging).
// The setting is given explicitly here (false) so a developer's own .env, which turns it on for them, cannot change this.
@SpringBootTest
@AutoConfigureMockMvc
@ImportTestcontainers(PostgresContainer.class)
@TestPropertySource(properties = "OPENAPI_ENABLED=false")
class OpenApiOffByDefaultTests {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void theDescriptionIsNotServedWhenItIsSwitchedOff() throws Exception {
		mockMvc.perform(get("/v3/api-docs")).andExpect(status().isNotFound());
	}

	@Test
	void theSwaggerPageIsNotServedEither() throws Exception {
		mockMvc.perform(get("/swagger-ui.html")).andExpect(status().isNotFound());
		mockMvc.perform(get("/swagger-ui/index.html")).andExpect(status().isNotFound());
	}

}
