package lk.halecosmetics.backend.billing;

import java.util.Arrays;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

// Settings under "hale.business": what the invoice prints about the business (BUSINESS_NAME, BUSINESS_ADDRESS, BUSINESS_PHONE,
// BUSINESS_EMAIL, BUSINESS_REGISTRATION_NUMBER) and the owner's terms (INVOICE_TERMS). The name and the phone are the owner's real
// ones; everything else is blank until the owner confirms it, and a blank is simply not printed: the invoice never shows a
// placeholder. The address may be several lines, separated by a vertical bar ("No. 12, Galle Road | Colombo 03").
@ConfigurationProperties("hale.business")
public record BusinessProperties(String name, String address, String phone, String email, String registrationNumber, String invoiceTerms) {

	public BusinessProperties {
		name = trimmed(name);
		address = trimmed(address);
		phone = trimmed(phone);
		email = trimmed(email);
		registrationNumber = trimmed(registrationNumber);
		invoiceTerms = trimmed(invoiceTerms);
	}

	public String displayName() {
		return name != null ? name : "HALE Cosmetics & Aesthetics";
	}

	// The address as separate lines, empty when there is none.
	public List<String> addressLines() {
		return address == null ? List.of() : Arrays.stream(address.split("\\|")).map(String::trim).filter(line -> !line.isEmpty()).toList();
	}

	private static String trimmed(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

}
