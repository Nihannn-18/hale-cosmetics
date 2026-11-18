package lk.halecosmetics.backend.common;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;

// A limit of nothing would refuse everyone, so the settings refuse to start with one, and say so. Each of the six limits
// is checked on its own, because each is a separate setting that someone can get wrong in .env.
class RateLimitPropertiesTests {

	private static RateLimitProperties with(int position, int value) {
		int[] limits = { 3, 2, 4, 5, 6, 7 };
		limits[position] = value;
		return new RateLimitProperties(limits[0], limits[1], limits[2], limits[3], limits[4], limits[5]);
	}

	@Test
	void everyLimitMustBeAtLeastOne() {
		List<String> names = List.of("login", "register", "order", "lookup", "quote", "booking");
		for (int position = 0; position < names.size(); position++) {
			int where = position;
			assertThatThrownBy(() -> with(where, 0)).as(names.get(position) + " of 0").isInstanceOf(IllegalStateException.class)
					.hasMessage("The rate limits must be at least 1 attempt.");
			assertThatThrownBy(() -> with(where, -5)).as(names.get(position) + " of -5").isInstanceOf(IllegalStateException.class);
			assertThat(with(where, 1)).as(names.get(position) + " of 1").isNotNull();
		}
	}

	@Test
	void theLimitsAreKeptInTheOrderTheyAreGiven() {
		RateLimitProperties limits = new RateLimitProperties(3, 2, 4, 5, 6, 7);

		assertThat(limits.loginPerMinute()).isEqualTo(3);
		assertThat(limits.registerPerHour()).isEqualTo(2);
		assertThat(limits.orderPerHour()).isEqualTo(4);
		assertThat(limits.lookupPerMinute()).isEqualTo(5);
		assertThat(limits.quotePerMinute()).isEqualTo(6);
		assertThat(limits.bookingPerHour()).isEqualTo(7);
	}

}
