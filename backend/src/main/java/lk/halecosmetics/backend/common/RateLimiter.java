package lk.halecosmetics.backend.common;

import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import io.github.bucket4j.TimeMeter;

// Slows down guessing. Each client address gets a "bucket" per rule: it holds a number of attempts, every attempt
// takes one out, and the bucket refills once the window has passed. An empty bucket means the attempt is refused.
@Component
public class RateLimiter {

	public record Verdict(boolean allowed, long retryAfterSeconds) {
	}

	private record Entry(Bucket bucket, long capacity) {
	}

	// Every this many checks, addresses that are back to a full bucket are forgotten, so memory stays small.
	private static final int SWEEP_EVERY = 500;

	private final Map<String, Entry> entries = new ConcurrentHashMap<>();
	private final AtomicInteger checks = new AtomicInteger();
	private final RateLimitProperties properties;
	private final TimeMeter clock;

	@Autowired
	public RateLimiter(RateLimitProperties properties) {
		this(properties, TimeMeter.SYSTEM_MILLISECONDS);
	}

	// Tests pass a clock they can move by hand.
	RateLimiter(RateLimitProperties properties, TimeMeter clock) {
		this.properties = properties;
		this.clock = clock;
	}

	public Verdict check(RateRule rule, String clientAddress) {
		if (checks.incrementAndGet() % SWEEP_EVERY == 0) {
			sweep();
		}
		Entry entry = entries.computeIfAbsent(rule + "|" + clientAddress, key -> newEntry(rule));
		ConsumptionProbe probe = entry.bucket().tryConsumeAndReturnRemaining(1);
		if (probe.isConsumed()) {
			return new Verdict(true, 0);
		}
		long seconds = (probe.getNanosToWaitForRefill() + 999_999_999L) / 1_000_000_000L;
		return new Verdict(false, Math.max(1, seconds));
	}

	void sweep() {
		entries.values().removeIf(entry -> entry.bucket().getAvailableTokens() >= entry.capacity());
	}

	int trackedClients() {
		return entries.size();
	}

	// For tests: start everyone with a full allowance again.
	public void clear() {
		entries.clear();
	}

	private Entry newEntry(RateRule rule) {
		long capacity = switch (rule) {
			case LOGIN -> properties.loginPerMinute();
			case REGISTER -> properties.registerPerHour();
			case ORDER -> properties.orderPerHour();
			case LOOKUP -> properties.lookupPerMinute();
			case QUOTE -> properties.quotePerMinute();
			case BOOKING -> properties.bookingPerHour();
		};
		Duration window = switch (rule) {
			case LOGIN, LOOKUP, QUOTE -> Duration.ofMinutes(1);
			case REGISTER, ORDER, BOOKING -> Duration.ofHours(1);
		};
		Bandwidth limit = Bandwidth.builder().capacity(capacity).refillIntervally(capacity, window).build();
		return new Entry(Bucket.builder().addLimit(limit).withCustomTimePrecision(clock).build(), capacity);
	}

}
