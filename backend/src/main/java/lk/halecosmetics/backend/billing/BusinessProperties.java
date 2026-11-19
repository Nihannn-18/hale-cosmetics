package lk.halecosmetics.backend.billing;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

// Settings under "hale.business": what the invoice and the public site say about the business (BUSINESS_NAME, BUSINESS_ADDRESS,
// BUSINESS_PHONE, BUSINESS_EMAIL, BUSINESS_HOURS), plus what only the invoice needs (BUSINESS_REGISTRATION_NUMBER and the owner's
// terms, INVOICE_TERMS). The name and the phone are the owner's real ones; everything else is blank until the owner confirms it, and
// a blank is simply not printed or shown: nothing ever shows a placeholder. The address may be several lines, separated by a
// vertical bar ("No. 12, Galle Road | Colombo 03"). The opening hours are written "days = hours", one entry per line, separated by a
// vertical bar too ("Monday - Friday = 9.00 - 18.00 | Sunday = Closed").
@ConfigurationProperties("hale.business")
public record BusinessProperties(String name, String address, String phone, String email, String registrationNumber, String invoiceTerms,
		String hours) {

	// One line of the opening hours: the days it is for and the hours, each as the owner wrote it.
	public record OpeningHours(String days, String hours) {
	}

	public BusinessProperties {
		name = trimmed(name);
		address = trimmed(address);
		phone = trimmed(phone);
		email = trimmed(email);
		registrationNumber = trimmed(registrationNumber);
		invoiceTerms = trimmed(invoiceTerms);
		hours = trimmed(hours);
		// Read once here so a typo in BUSINESS_HOURS stops the start with a message, instead of the site quietly missing a line.
		parseHours(hours);
	}

	public String displayName() {
		return name != null ? name : "HALE Cosmetics & Aesthetics";
	}

	// The address as separate lines, empty when there is none.
	public List<String> addressLines() {
		return address == null ? List.of() : Arrays.stream(address.split("\\|")).map(String::trim).filter(line -> !line.isEmpty()).toList();
	}

	// The opening hours as separate entries, in the order they were written, empty when there are none.
	public List<OpeningHours> openingHours() {
		return parseHours(hours);
	}

	private static List<OpeningHours> parseHours(String text) {
		if (text == null) {
			return List.of();
		}
		List<OpeningHours> entries = new ArrayList<>();
		for (String part : text.split("\\|")) {
			String entry = part.trim();
			if (entry.isEmpty()) {
				continue;
			}
			// Split at the first equals sign only, so a time like "9:00" or a note with an equals sign stays whole.
			int equals = entry.indexOf('=');
			String days = equals < 0 ? "" : entry.substring(0, equals).trim();
			String when = equals < 0 ? "" : entry.substring(equals + 1).trim();
			if (days.isEmpty() || when.isEmpty()) {
				throw new IllegalArgumentException(
						"hale.business.hours (BUSINESS_HOURS): write each entry as 'days = hours' and separate entries with |, but this one is not: '"
								+ entry + "'");
			}
			entries.add(new OpeningHours(days, when));
		}
		return List.copyOf(entries);
	}

	private static String trimmed(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

}
