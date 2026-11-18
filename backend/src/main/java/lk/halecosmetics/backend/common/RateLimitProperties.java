package lk.halecosmetics.backend.common;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

// Settings under "hale.rate-limit": how many attempts one address may make.
@ConfigurationProperties("hale.rate-limit")
public record RateLimitProperties(
		@DefaultValue("10") int loginPerMinute,
		@DefaultValue("10") int registerPerHour,
		@DefaultValue("10") int orderPerHour,
		@DefaultValue("10") int lookupPerMinute,
		@DefaultValue("60") int quotePerMinute,
		@DefaultValue("10") int bookingPerHour) {

	public RateLimitProperties {
		if (loginPerMinute < 1 || registerPerHour < 1 || orderPerHour < 1 || lookupPerMinute < 1
				|| quotePerMinute < 1 || bookingPerHour < 1) {
			throw new IllegalStateException("The rate limits must be at least 1 attempt.");
		}
	}

}
