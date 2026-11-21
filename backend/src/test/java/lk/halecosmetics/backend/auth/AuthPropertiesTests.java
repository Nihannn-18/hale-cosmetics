package lk.halecosmetics.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

class AuthPropertiesTests {

	private static AuthProperties withSecret(String secret) {
		return new AuthProperties(secret, Duration.ofHours(2), Duration.ofDays(7), true, null, "http://localhost:3000",
				null, null);
	}

	@Test
	void aSecretOf32CharactersOrMoreIsAccepted() {
		assertThat(withSecret("0123456789abcdef0123456789abcdef").jwtSecret()).hasSize(32);
	}

	@ParameterizedTest
	@NullAndEmptySource
	@ValueSource(strings = { "   ", "too-short", "0123456789abcdef0123456789abcde" })
	void theBackendRefusesToStartWithoutAUsableSigningKeyAndSaysHowToFixIt(String secret) {
		assertThatThrownBy(() -> withSecret(secret)).isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("JWT_SECRET").hasMessageContaining("make setup");
	}

	@Test
	void blankOptionalValuesCountAsNotSet() {
		AuthProperties properties = new AuthProperties("0123456789abcdef0123456789abcdef", Duration.ofHours(2),
				Duration.ofDays(7), true, "  ", "http://localhost:3000", "", " ");

		assertThat(properties.cookieDomain()).isNull();
		assertThat(properties.ownerEmail()).isNull();
		assertThat(properties.ownerPassword()).isNull();
	}

}
