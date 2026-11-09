package lk.halecosmetics.backend.common;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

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

}
