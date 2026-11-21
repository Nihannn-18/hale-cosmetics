package lk.halecosmetics.backend.billing;

import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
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

// GET /business: what the public site may say about the business (the Visit us section, the contact lines). It is the same
// configuration the invoice prints (hale.business.*), so the owner confirms each detail in one place. Nothing here is private,
// but the registration number and the invoice terms are for invoices only, so they are not sent. The settings are given under the
// names the owner uses in .env (BUSINESS_NAME and the others), so this also checks that application.properties maps each of them.
@SpringBootTest
@AutoConfigureMockMvc
@ImportTestcontainers(PostgresContainer.class)
@TestPropertySource(properties = {
		"BUSINESS_NAME=Hale Test Studio",
		"BUSINESS_PHONE=0771112233",
		"BUSINESS_ADDRESS=No. 12, Galle Road | Colombo 03",
		"BUSINESS_EMAIL=hello@example.lk",
		"BUSINESS_HOURS=Monday - Friday = 9.00 - 18.00 | Saturday = 9.00 - 15.00 | Sunday = Closed",
		"BUSINESS_REGISTRATION_NUMBER=PV 00012345",
		"INVOICE_TERMS=Goods remain the property of HALE until paid in full." })
class BusinessApiTests {

	@Autowired
	private MockMvc mockMvc;

	@Test
	void aGuestCanReadItWithNoLogin() throws Exception {
		mockMvc.perform(get("/api/v1/business")).andExpect(status().isOk());
	}

	@Test
	void givesTheNameThePhoneAndTheEmailAsConfigured() throws Exception {
		mockMvc.perform(get("/api/v1/business"))
				.andExpect(jsonPath("$.name").value("Hale Test Studio"))
				.andExpect(jsonPath("$.phone").value("0771112233"))
				.andExpect(jsonPath("$.email").value("hello@example.lk"));
	}

	@Test
	void givesTheAddressAsSeparateLines() throws Exception {
		mockMvc.perform(get("/api/v1/business"))
				.andExpect(jsonPath("$.addressLines.length()").value(2))
				.andExpect(jsonPath("$.addressLines[0]").value("No. 12, Galle Road"))
				.andExpect(jsonPath("$.addressLines[1]").value("Colombo 03"));
	}

	@Test
	void givesTheOpeningHoursInTheOrderTheyWereWritten() throws Exception {
		mockMvc.perform(get("/api/v1/business"))
				.andExpect(jsonPath("$.openingHours.length()").value(3))
				.andExpect(jsonPath("$.openingHours[0].days").value("Monday - Friday"))
				.andExpect(jsonPath("$.openingHours[0].hours").value("9.00 - 18.00"))
				.andExpect(jsonPath("$.openingHours[1].days").value("Saturday"))
				.andExpect(jsonPath("$.openingHours[1].hours").value("9.00 - 15.00"))
				.andExpect(jsonPath("$.openingHours[2].days").value("Sunday"))
				.andExpect(jsonPath("$.openingHours[2].hours").value("Closed"));
	}

	@Test
	void anOpeningHoursEntryHasOnlyDaysAndHours() throws Exception {
		mockMvc.perform(get("/api/v1/business"))
				.andExpect(jsonPath("$.openingHours[0].length()").value(2))
				.andExpect(jsonPath("$.openingHours[0]", hasKey("days")))
				.andExpect(jsonPath("$.openingHours[0]", hasKey("hours")));
	}

	@Test
	void holdsExactlyTheDocumentedFieldsAndNothingForInvoicesOnly() throws Exception {
		mockMvc.perform(get("/api/v1/business"))
				.andExpect(jsonPath("$.length()").value(5))
				.andExpect(jsonPath("$", hasKey("name")))
				.andExpect(jsonPath("$", hasKey("phone")))
				.andExpect(jsonPath("$", hasKey("email")))
				.andExpect(jsonPath("$", hasKey("addressLines")))
				.andExpect(jsonPath("$", hasKey("openingHours")))
				.andExpect(jsonPath("$", not(hasKey("registrationNumber"))))
				.andExpect(jsonPath("$", not(hasKey("invoiceTerms"))));
	}

	@Test
	void nobodyCanChangeItThroughTheApi() throws Exception {
		mockMvc.perform(post("/api/v1/business").with(csrf())).andExpect(status().isUnauthorized());
		mockMvc.perform(put("/api/v1/business").with(csrf())).andExpect(status().isUnauthorized());
		mockMvc.perform(delete("/api/v1/business").with(csrf())).andExpect(status().isUnauthorized());
	}

}
