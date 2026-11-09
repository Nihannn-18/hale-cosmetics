package lk.halecosmetics.backend.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

class NormaliseTests {

	@Test
	void emailIsTrimmedAndLowercased() {
		assertThat(Normalise.email("  Nimali@Example.COM ")).isEqualTo("nimali@example.com");
	}

	@Test
	void anEmailThatIsAlreadyNormalInStaysTheSame() {
		assertThat(Normalise.email("nimali@example.com")).isEqualTo("nimali@example.com");
	}

	@Test
	void noEmailStaysNoEmail() {
		assertThat(Normalise.email(null)).isNull();
	}

	// Phones are stored as digits with the country code: 94771234567. People type them many ways.
	@ParameterizedTest
	@CsvSource(delimiter = '|', value = {
			"0771234567|94771234567",
			"077 123 4567|94771234567",
			"077-123-4567|94771234567",
			"(077) 123.4567|94771234567",
			"+94 77 123 4567|94771234567",
			"+94771234567|94771234567",
			"0094771234567|94771234567",
			"94771234567|94771234567",
			"771234567|94771234567",
			"0112345678|94112345678",
			"  0771234567  |94771234567" })
	void aSriLankanPhoneBecomesDigitsWithTheCountryCode(String typed, String stored) {
		assertThat(Normalise.phone(typed)).isEqualTo(stored);
	}

	@ParameterizedTest
	@NullAndEmptySource
	@ValueSource(strings = { "   ", "abc", "07712345", "077123456789", "+1 202 555 0143", "077 123 45x7", "94 77 123 456", "0" })
	void aNumberThatCannotBeSriLankanIsRejectedWithNull(String typed) {
		assertThat(Normalise.phone(typed)).isNull();
	}

}
