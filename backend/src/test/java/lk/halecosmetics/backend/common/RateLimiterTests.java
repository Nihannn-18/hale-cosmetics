package lk.halecosmetics.backend.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.concurrent.atomic.AtomicLong;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import io.github.bucket4j.TimeMeter;
import lk.halecosmetics.backend.common.RateLimiter.Verdict;

// The limiter on its own, with a clock the test moves by hand, so no test has to wait a real minute.
class RateLimiterTests {

	private final AtomicLong nanos = new AtomicLong();
	private RateLimiter limiter;

	private final TimeMeter clock = new TimeMeter() {
		@Override
		public long currentTimeNanos() {
			return nanos.get();
		}

		@Override
		public boolean isWallClockBased() {
			return false;
		}
	};

	@BeforeEach
	void aLimiterOfThreeLoginsAMinuteAndTwoRegistrationsAnHour() {
		limiter = new RateLimiter(new RateLimitProperties(3, 2, 4, 5, 6, 7), clock);
	}

	private void passTime(Duration time) {
		nanos.addAndGet(time.toNanos());
	}

	@Test
	void allowsUpToTheLimitThenRefuses() {
		for (int i = 0; i < 3; i++) {
			assertThat(limiter.check(RateRule.LOGIN, "10.0.0.1").allowed()).isTrue();
		}

		Verdict fourth = limiter.check(RateRule.LOGIN, "10.0.0.1");

		assertThat(fourth.allowed()).isFalse();
	}

	@Test
	void saysHowLongToWaitInWholeSecondsAndNeverZero() {
		for (int i = 0; i < 3; i++) {
			limiter.check(RateRule.LOGIN, "10.0.0.1");
		}

		Verdict refused = limiter.check(RateRule.LOGIN, "10.0.0.1");

		assertThat(refused.retryAfterSeconds()).isBetween(1L, 60L);
	}

	@Test
	void eachAddressHasItsOwnAllowance() {
		for (int i = 0; i < 3; i++) {
			limiter.check(RateRule.LOGIN, "10.0.0.1");
		}

		assertThat(limiter.check(RateRule.LOGIN, "10.0.0.1").allowed()).isFalse();
		assertThat(limiter.check(RateRule.LOGIN, "10.0.0.2").allowed()).isTrue();
	}

	@Test
	void loginAndRegistrationAreCountedSeparately() {
		for (int i = 0; i < 3; i++) {
			limiter.check(RateRule.LOGIN, "10.0.0.1");
		}

		assertThat(limiter.check(RateRule.REGISTER, "10.0.0.1").allowed()).isTrue();
	}

	@Test
	void registrationUsesItsOwnLimitAndItsOwnWindow() {
		assertThat(limiter.check(RateRule.REGISTER, "10.0.0.1").allowed()).isTrue();
		assertThat(limiter.check(RateRule.REGISTER, "10.0.0.1").allowed()).isTrue();
		Verdict refused = limiter.check(RateRule.REGISTER, "10.0.0.1");

		assertThat(refused.allowed()).isFalse();
		assertThat(refused.retryAfterSeconds()).isBetween(61L, 3600L);
	}

	@Test
	void ordersUseTheirOwnLimitAndTheirOwnWindowOfAnHour() {
		for (int i = 0; i < 3; i++) {
			limiter.check(RateRule.LOGIN, "10.0.0.1");
		}
		for (int i = 0; i < 4; i++) {
			assertThat(limiter.check(RateRule.ORDER, "10.0.0.1").allowed()).isTrue();
		}
		Verdict refused = limiter.check(RateRule.ORDER, "10.0.0.1");

		assertThat(refused.allowed()).isFalse();
		assertThat(refused.retryAfterSeconds()).isBetween(61L, 3600L);

		passTime(Duration.ofMinutes(61));

		assertThat(limiter.check(RateRule.ORDER, "10.0.0.1").allowed()).isTrue();
	}

	@Test
	void orderLookupsUseTheirOwnLimitAndTheirOwnWindowOfAMinute() {
		for (int i = 0; i < 4; i++) {
			limiter.check(RateRule.ORDER, "10.0.0.1");
		}
		for (int i = 0; i < 5; i++) {
			assertThat(limiter.check(RateRule.LOOKUP, "10.0.0.1").allowed()).isTrue();
		}
		Verdict refused = limiter.check(RateRule.LOOKUP, "10.0.0.1");

		assertThat(refused.allowed()).isFalse();
		assertThat(refused.retryAfterSeconds()).isBetween(1L, 60L);

		passTime(Duration.ofSeconds(61));

		assertThat(limiter.check(RateRule.LOOKUP, "10.0.0.1").allowed()).isTrue();
	}

	@Test
	void quotesUseTheirOwnLimitAndTheirOwnWindowOfAMinute() {
		for (int i = 0; i < 5; i++) {
			limiter.check(RateRule.LOOKUP, "10.0.0.1");
		}
		for (int i = 0; i < 6; i++) {
			assertThat(limiter.check(RateRule.QUOTE, "10.0.0.1").allowed()).isTrue();
		}
		Verdict refused = limiter.check(RateRule.QUOTE, "10.0.0.1");

		assertThat(refused.allowed()).isFalse();
		assertThat(refused.retryAfterSeconds()).isBetween(1L, 60L);

		passTime(Duration.ofSeconds(61));

		assertThat(limiter.check(RateRule.QUOTE, "10.0.0.1").allowed()).isTrue();
	}

	@Test
	void bookingRequestsUseTheirOwnLimitAndTheirOwnWindowOfAnHour() {
		for (int i = 0; i < 4; i++) {
			limiter.check(RateRule.ORDER, "10.0.0.1");
		}
		for (int i = 0; i < 7; i++) {
			assertThat(limiter.check(RateRule.BOOKING, "10.0.0.1").allowed()).isTrue();
		}
		Verdict refused = limiter.check(RateRule.BOOKING, "10.0.0.1");

		assertThat(refused.allowed()).isFalse();
		assertThat(refused.retryAfterSeconds()).isBetween(61L, 3600L);
		assertThat(limiter.check(RateRule.ORDER, "10.0.0.1").allowed()).isFalse();

		passTime(Duration.ofMinutes(61));

		assertThat(limiter.check(RateRule.BOOKING, "10.0.0.1").allowed()).isTrue();
	}

	@Test
	void allowsAgainOnceTheWindowHasPassed() {
		for (int i = 0; i < 3; i++) {
			limiter.check(RateRule.LOGIN, "10.0.0.1");
		}
		assertThat(limiter.check(RateRule.LOGIN, "10.0.0.1").allowed()).isFalse();

		passTime(Duration.ofSeconds(61));

		assertThat(limiter.check(RateRule.LOGIN, "10.0.0.1").allowed()).isTrue();
	}

	@Test
	void aRefusedAttemptDoesNotExtendTheWait() {
		for (int i = 0; i < 3; i++) {
			limiter.check(RateRule.LOGIN, "10.0.0.1");
		}
		for (int i = 0; i < 20; i++) {
			limiter.check(RateRule.LOGIN, "10.0.0.1");
		}

		passTime(Duration.ofSeconds(61));

		assertThat(limiter.check(RateRule.LOGIN, "10.0.0.1").allowed()).isTrue();
	}

	@Test
	void forgetsAddressesThatAreBackToFullSoMemoryStaysSmall() {
		limiter.check(RateRule.LOGIN, "10.0.0.1");
		limiter.check(RateRule.LOGIN, "10.0.0.2");
		assertThat(limiter.trackedClients()).isEqualTo(2);

		passTime(Duration.ofMinutes(2));
		limiter.sweep();

		assertThat(limiter.trackedClients()).isZero();
	}

	@Test
	void keepsAddressesThatAreStillUsedUpDuringASweep() {
		for (int i = 0; i < 3; i++) {
			limiter.check(RateRule.LOGIN, "10.0.0.1");
		}

		limiter.sweep();

		assertThat(limiter.trackedClients()).isEqualTo(1);
		assertThat(limiter.check(RateRule.LOGIN, "10.0.0.1").allowed()).isFalse();
	}

}
