package lk.halecosmetics.backend.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lk.halecosmetics.backend.common.SriLankanPhone;

// Who is ordering or asking for an appointment. Needed from a guest; a logged-in customer's own record is used instead and
// this is ignored. Text people paste often has spaces around it, so everything is trimmed before it is checked or saved.
public record ContactDetails(
		@NotBlank(message = "Enter your name.") @Size(max = 150, message = "The name must be 150 characters or fewer.") String fullName,
		@NotBlank(message = "Enter your phone number.") @SriLankanPhone @Size(max = 30) String phone,
		@NotBlank(message = "Enter your email.") @Email(message = "Enter a valid email address.") @Size(max = 255) String email) {

	public ContactDetails {
		fullName = trimmed(fullName);
		phone = trimmed(phone);
		email = trimmed(email);
	}

	private static String trimmed(String value) {
		return value == null ? null : value.trim();
	}

}
