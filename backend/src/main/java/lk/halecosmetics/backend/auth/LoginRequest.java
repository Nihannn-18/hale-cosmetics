package lk.halecosmetics.backend.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
		@NotBlank @Size(max = 255) String email,
		// BCrypt only reads the first 72 bytes, so there is no use in accepting megabytes of "password".
		@NotBlank @Size(max = 128) String password) {
}
