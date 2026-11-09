package lk.halecosmetics.backend.common;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

import lk.halecosmetics.backend.PostgresContainer;

@SpringBootTest
@AutoConfigureMockMvc
@ImportTestcontainers(PostgresContainer.class)
class SecurityBaseTests {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void healthIsOpenWithoutLogin() throws Exception {
		mockMvc.perform(get("/actuator/health"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("UP"));
	}

	@Test
	void unknownApiPathNeedsLoginAndUsesTheStandardErrorShape() throws Exception {
		mockMvc.perform(get("/api/v1/not-a-real-endpoint"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.code").value("UNAUTHENTICATED"))
				.andExpect(jsonPath("$.message").isNotEmpty())
				.andExpect(jsonPath("$.fieldErrors").isArray())
				.andExpect(jsonPath("$.fieldErrors").isEmpty());
	}

	@Test
	void otherActuatorEndpointsStayClosed() throws Exception {
		mockMvc.perform(get("/actuator/env"))
				.andExpect(status().isUnauthorized());
	}

}
