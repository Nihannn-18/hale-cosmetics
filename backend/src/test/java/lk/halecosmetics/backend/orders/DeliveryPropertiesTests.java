package lk.halecosmetics.backend.orders;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;

import org.junit.jupiter.api.Test;

// The flat delivery fee (hale.delivery.flat-fee) is money, so a wrong value stops the backend from starting
// instead of quietly charging customers the wrong amount.
class DeliveryPropertiesTests {

	@Test
	void theFeeAlwaysHasTwoDecimals() {
		assertThat(new DeliveryProperties(new BigDecimal("450")).flatFee()).isEqualTo(new BigDecimal("450.00"));
		assertThat(new DeliveryProperties(new BigDecimal("450.5")).flatFee()).isEqualTo(new BigDecimal("450.50"));
		assertThat(new DeliveryProperties(new BigDecimal("450.50")).flatFee()).isEqualTo(new BigDecimal("450.50"));
	}

	@Test
	void zeroIsAllowedBecauseTheOwnerHasNotSetAFeeYet() {
		assertThat(new DeliveryProperties(BigDecimal.ZERO).flatFee()).isEqualTo(new BigDecimal("0.00"));
	}

	@Test
	void aNegativeFeeIsRefusedAndTheMessageNamesTheSetting() {
		assertThatThrownBy(() -> new DeliveryProperties(new BigDecimal("-1"))).isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("hale.delivery.flat-fee");
	}

	@Test
	void moreThanTwoDecimalsIsRefused() {
		assertThatThrownBy(() -> new DeliveryProperties(new BigDecimal("450.505")))
				.isInstanceOf(IllegalStateException.class).hasMessageContaining("hale.delivery.flat-fee");
	}

	@Test
	void aMissingFeeIsRefused() {
		assertThatThrownBy(() -> new DeliveryProperties(null)).isInstanceOf(IllegalStateException.class)
				.hasMessageContaining("hale.delivery.flat-fee");
	}

}
