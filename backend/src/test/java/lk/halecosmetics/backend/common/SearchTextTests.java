package lk.halecosmetics.backend.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

// What an owner's search box turns typed text into: a LIKE pattern, and the digits of a phone. Plain unit tests, no database.
class SearchTextTests {

	@Test
	void aPatternMatchesTheTextAnywhereInAnyCase() {
		assertThat(SearchText.likePattern("Dinuka")).isEqualTo("%dinuka%");
		assertThat(SearchText.likePattern("HC-0007")).isEqualTo("%hc-0007%");
		assertThat(SearchText.likePattern("a b")).isEqualTo("%a b%");
	}

	@Test
	void aPercentAnUnderscoreAndABackslashMatchThemselves() {
		assertThat(SearchText.likePattern("100%")).isEqualTo("%100\\%%");
		assertThat(SearchText.likePattern("a_b")).isEqualTo("%a\\_b%");
		assertThat(SearchText.likePattern("a\\b")).isEqualTo("%a\\\\b%");
		assertThat(SearchText.likePattern("%_\\")).isEqualTo("%\\%\\_\\\\%");
	}

	@Test
	void theEscapeCharacterIsTheBackslash() {
		assertThat(SearchText.LIKE_ESCAPE).isEqualTo('\\');
	}

	@Test
	void aPhoneTypedAnyWayGivesItsDigitsWithoutTheLeadingZero() {
		assertThat(SearchText.phoneFragment("0771234567")).isEqualTo("771234567");
		assertThat(SearchText.phoneFragment("077 123 4567")).isEqualTo("771234567");
		assertThat(SearchText.phoneFragment("077-123-4567")).isEqualTo("771234567");
		assertThat(SearchText.phoneFragment("(077) 123.4567")).isEqualTo("771234567");
		assertThat(SearchText.phoneFragment("+94 77 123 4567")).isEqualTo("94771234567");
		assertThat(SearchText.phoneFragment("94771234567")).isEqualTo("94771234567");
		assertThat(SearchText.phoneFragment("  771234567  ")).isEqualTo("771234567");
	}

	@Test
	void aPieceOfAPhoneOfThreeDigitsOrMoreCounts() {
		assertThat(SearchText.phoneFragment("123")).isEqualTo("123");
		assertThat(SearchText.phoneFragment("1234")).isEqualTo("1234");
		assertThat(SearchText.phoneFragment("0123")).isEqualTo("123");
	}

	@Test
	void textThatIsNotAPhoneGivesNull() {
		for (String text : new String[] { "", "12", "07", "HC-0001", "ORD-000123", "Nimali", "077 abc", "1.2", "+", "--", "12a34" }) {
			assertThat(SearchText.phoneFragment(text)).as(text).isNull();
		}
	}

}
