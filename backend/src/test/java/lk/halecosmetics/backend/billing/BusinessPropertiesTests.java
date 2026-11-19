package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

// What the invoice knows about the business, and how a blank setting is treated. Plain unit tests, no database.
class BusinessPropertiesTests {

	@Test
	void aBlankOrMissingSettingIsNothingAtAll() {
		BusinessProperties blank = new BusinessProperties("", "  ", null, "\t", "", "\n", null);

		assertThat(blank.name()).isNull();
		assertThat(blank.address()).isNull();
		assertThat(blank.phone()).isNull();
		assertThat(blank.email()).isNull();
		assertThat(blank.registrationNumber()).isNull();
		assertThat(blank.invoiceTerms()).isNull();
	}

	@Test
	void aSettingIsTrimmed() {
		BusinessProperties set = new BusinessProperties(" HALE ", " No. 1 ", " 0777654756 ", " a@b.lk ", " PV 1 ", " Terms. ", null);

		assertThat(set.name()).isEqualTo("HALE");
		assertThat(set.address()).isEqualTo("No. 1");
		assertThat(set.phone()).isEqualTo("0777654756");
		assertThat(set.email()).isEqualTo("a@b.lk");
		assertThat(set.registrationNumber()).isEqualTo("PV 1");
		assertThat(set.invoiceTerms()).isEqualTo("Terms.");
	}

	@Test
	void theNameFallsBackToTheOwnersBusinessName() {
		assertThat(new BusinessProperties(null, null, null, null, null, null, null).displayName()).isEqualTo("HALE Cosmetics & Aesthetics");
		assertThat(new BusinessProperties("Hale Studio", null, null, null, null, null, null).displayName()).isEqualTo("Hale Studio");
	}

	@Test
	void anAddressIsSplitIntoLinesAtTheVerticalBar() {
		assertThat(new BusinessProperties(null, "No. 12, Galle Road | Colombo 03 |  | Sri Lanka", null, null, null, null, null).addressLines())
				.containsExactly("No. 12, Galle Road", "Colombo 03", "Sri Lanka");
		assertThat(new BusinessProperties(null, "No. 12, Galle Road, Colombo 03", null, null, null, null, null).addressLines())
				.containsExactly("No. 12, Galle Road, Colombo 03");
	}

	@Test
	void noAddressMeansNoLines() {
		assertThat(new BusinessProperties(null, null, null, null, null, null, null).addressLines()).isEmpty();
		assertThat(new BusinessProperties(null, " | ", null, null, null, null, null).addressLines()).isEmpty();
	}

	// --- opening hours: "days = hours | days = hours", the bar and the equals sign being the only punctuation that means anything ---

	@Test
	void openingHoursAreEntriesOfDaysAndHoursInTheOrderWritten() {
		BusinessProperties set = withHours("Monday - Friday = 9.00 - 18.00 | Saturday = 9.00 - 15.00 | Sunday = Closed");

		assertThat(set.openingHours()).containsExactly(
				new BusinessProperties.OpeningHours("Monday - Friday", "9.00 - 18.00"),
				new BusinessProperties.OpeningHours("Saturday", "9.00 - 15.00"),
				new BusinessProperties.OpeningHours("Sunday", "Closed"));
	}

	@Test
	void openingHoursKeepAColonInATime() {
		assertThat(withHours("Monday = 9:00 - 18:00").openingHours())
				.containsExactly(new BusinessProperties.OpeningHours("Monday", "9:00 - 18:00"));
	}

	@Test
	void openingHoursAreSplitAtTheFirstEqualsSignOnly() {
		assertThat(withHours("Mon = 9.00 = 10.00").openingHours())
				.containsExactly(new BusinessProperties.OpeningHours("Mon", "9.00 = 10.00"));
	}

	@Test
	void spacesAroundEachPartAreTrimmed() {
		assertThat(withHours("  Monday  =  9.00  ").openingHours())
				.containsExactly(new BusinessProperties.OpeningHours("Monday", "9.00"));
	}

	@Test
	void emptyEntriesBetweenBarsAreIgnored() {
		assertThat(withHours("Monday = 9.00 |  | Sunday = Closed |").openingHours()).hasSize(2);
	}

	@Test
	void noOpeningHoursMeansNoEntries() {
		assertThat(withHours(null).openingHours()).isEmpty();
		assertThat(withHours("  ").openingHours()).isEmpty();
		assertThat(withHours(" | ").openingHours()).isEmpty();
	}

	@Test
	void anEntryWithoutAnEqualsSignStopsTheStartWithAMessageThatNamesIt() {
		assertThatThrownBy(() -> withHours("Monday = 9.00 | Sunday"))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("hale.business.hours")
				.hasMessageContaining("Sunday");
	}

	@Test
	void anEntryWithNoDaysStopsTheStart() {
		assertThatThrownBy(() -> withHours(" = 9.00"))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("= 9.00");
	}

	@Test
	void anEntryWithNoHoursStopsTheStart() {
		assertThatThrownBy(() -> withHours("Monday = "))
				.isInstanceOf(IllegalArgumentException.class)
				.hasMessageContaining("Monday =");
	}

	private static BusinessProperties withHours(String openingHours) {
		return new BusinessProperties(null, null, null, null, null, null, openingHours);
	}

}
