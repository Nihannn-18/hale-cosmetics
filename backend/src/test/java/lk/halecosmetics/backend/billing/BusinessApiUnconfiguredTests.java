package lk.halecosmetics.backend.billing;

import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import lk.halecosmetics.backend.PostgresContainer;

// The state before the owner confirms the address, the email and the opening hours: the answer holds the name and the phone and
// nothing made up. What is not set is an empty list or absent, never a blank, "null" or a placeholder, so the site can leave
// that part out. The settings are blanked here on purpose, so a developer's own .env cannot change what this checks.
@SpringBootTest
@AutoConfigureMockMvc
@ImportTestcontainers(PostgresContainer.class)
@TestPropertySource(properties = {
		"hale.business.name=",
		"hale.business.phone=",
		"hale.business.address=",
		"hale.business.email=",
		"hale.business.hours=" })
class BusinessApiUnconfiguredTests {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void withNothingSetItStillAnswersWithTheOwnersNameAndNoAddressEmailOrHours() throws Exception {
		mockMvc.perform(get("/api/v1/business"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.name").value("HALE Cosmetics & Aesthetics"))
				.andExpect(jsonPath("$.addressLines.length()").value(0))
				.andExpect(jsonPath("$.openingHours.length()").value(0))
				.andExpect(jsonPath("$", not(hasKey("email"))));
	}

	@Test
	void aBlankPhoneIsLeftOutInsteadOfSentAsEmpty() throws Exception {
		mockMvc.perform(get("/api/v1/business")).andExpect(jsonPath("$", not(hasKey("phone"))));
	}

}
