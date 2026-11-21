package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.NullAndEmptySource;
import org.junit.jupiter.params.provider.ValueSource;

// The bank details for transfers are real account numbers, so they only come from settings and are shown only when
// every one of them has been filled in.
class BankPropertiesTests {

	@Test
	void thereAreDetailsToShowWhenAllThreeAreFilledIn() {
		assertThat(new BankProperties("Test Bank PLC", "Hale Test Account", "000123456").isConfigured()).isTrue();
	}

	@ParameterizedTest
	@NullAndEmptySource
	@ValueSource(strings = { "   " })
	void aBlankOrMissingValueMeansTheDetailsAreNotSetUp(String blank) {
		assertThat(new BankProperties(blank, "Hale Test Account", "000123456").isConfigured()).isFalse();
		assertThat(new BankProperties("Test Bank PLC", blank, "000123456").isConfigured()).isFalse();
		assertThat(new BankProperties("Test Bank PLC", "Hale Test Account", blank).isConfigured()).isFalse();
	}

	@Test
	void nothingFilledInIsNotSetUp() {
		assertThat(new BankProperties(null, null, null).isConfigured()).isFalse();
	}

	@Test
	void valuesAreTrimmed() {
		BankProperties properties = new BankProperties("  Test Bank PLC ", " Hale Test Account ", " 000123456 ");

		assertThat(properties.name()).isEqualTo("Test Bank PLC");
		assertThat(properties.accountName()).isEqualTo("Hale Test Account");
		assertThat(properties.accountNumber()).isEqualTo("000123456");
	}

}
