package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

// What the invoice knows about the business, and how a blank setting is treated. Plain unit tests, no database.
class BusinessPropertiesTests {

	@Test
	void aBlankOrMissingSettingIsNothingAtAll() {
		BusinessProperties blank = new BusinessProperties("", "  ", null, "\t", "", "\n");

		assertThat(blank.name()).isNull();
		assertThat(blank.address()).isNull();
		assertThat(blank.phone()).isNull();
		assertThat(blank.email()).isNull();
		assertThat(blank.registrationNumber()).isNull();
		assertThat(blank.invoiceTerms()).isNull();
	}

	@Test
	void aSettingIsTrimmed() {
		BusinessProperties set = new BusinessProperties(" HALE ", " No. 1 ", " 0777654756 ", " a@b.lk ", " PV 1 ", " Terms. ");

		assertThat(set.name()).isEqualTo("HALE");
		assertThat(set.address()).isEqualTo("No. 1");
		assertThat(set.phone()).isEqualTo("0777654756");
		assertThat(set.email()).isEqualTo("a@b.lk");
		assertThat(set.registrationNumber()).isEqualTo("PV 1");
		assertThat(set.invoiceTerms()).isEqualTo("Terms.");
	}

	@Test
	void theNameFallsBackToTheOwnersBusinessName() {
		assertThat(new BusinessProperties(null, null, null, null, null, null).displayName()).isEqualTo("HALE Cosmetics & Aesthetics");
		assertThat(new BusinessProperties("Hale Studio", null, null, null, null, null).displayName()).isEqualTo("Hale Studio");
	}

	@Test
	void anAddressIsSplitIntoLinesAtTheVerticalBar() {
		assertThat(new BusinessProperties(null, "No. 12, Galle Road | Colombo 03 |  | Sri Lanka", null, null, null, null).addressLines())
				.containsExactly("No. 12, Galle Road", "Colombo 03", "Sri Lanka");
		assertThat(new BusinessProperties(null, "No. 12, Galle Road, Colombo 03", null, null, null, null).addressLines())
				.containsExactly("No. 12, Galle Road, Colombo 03");
	}

	@Test
	void noAddressMeansNoLines() {
		assertThat(new BusinessProperties(null, null, null, null, null, null).addressLines()).isEmpty();
		assertThat(new BusinessProperties(null, " | ", null, null, null, null).addressLines()).isEmpty();
	}

}
