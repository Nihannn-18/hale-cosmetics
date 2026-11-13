package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

// Settings under "hale.delivery": the flat fee a delivery order pays, in LKR. It is 0 until the owner sets it
// (DELIVERY_FLAT_FEE). Money, so a wrong value stops the backend from starting instead of charging the wrong amount.
@ConfigurationProperties("hale.delivery")
public record DeliveryProperties(@DefaultValue("0") BigDecimal flatFee) {

	public DeliveryProperties {
		if (flatFee == null || flatFee.signum() < 0 || flatFee.stripTrailingZeros().scale() > 2) {
			throw new IllegalStateException(
					"hale.delivery.flat-fee must be an amount in LKR: zero or more, with at most two decimals.");
		}
		flatFee = flatFee.setScale(2);
	}

}
