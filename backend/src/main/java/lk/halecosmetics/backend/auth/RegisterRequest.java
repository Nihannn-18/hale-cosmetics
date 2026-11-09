package lk.halecosmetics.backend.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lk.halecosmetics.backend.common.SriLankanPhone;

public record RegisterRequest(
		@NotBlank @Size(max = 150) String fullName,
		@NotBlank @Email @Size(max = 255) String email,
		@NotBlank @SriLankanPhone @Size(max = 30) String phone,
		@NotBlank @Size(min = 10, max = 128) String password) {

	// Text people paste often has spaces around it. Trimming happens before the checks, so " a@b.lk " is fine.
	// The password is left exactly as typed.
	public RegisterRequest {
		fullName = trimmed(fullName);
		email = trimmed(email);
		phone = trimmed(phone);
	}

	private static String trimmed(String value) {
		return value == null ? null : value.trim();
	}

}
