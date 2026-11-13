package lk.halecosmetics.backend.orders;

import java.time.Instant;
import java.util.Locale;

import org.springframework.data.jpa.domain.Specification;

// Small query pieces the owner's order list combines, depending on which filters the request has.
final class OrderSpecifications {

	private static final char ESCAPE = '\\';

	private OrderSpecifications() {
	}

	static Specification<Order> hasStatus(OrderStatus status) {
		return (root, query, builder) -> builder.equal(root.get("status"), status);
	}

	// From this moment on (the first instant of the first day).
	static Specification<Order> placedFrom(Instant from) {
		return (root, query, builder) -> builder.greaterThanOrEqualTo(root.get("createdAt"), from);
	}

	// Before this moment (the first instant of the day AFTER the last day), so the last day is fully included.
	static Specification<Order> placedBefore(Instant before) {
		return (root, query, builder) -> builder.lessThan(root.get("createdAt"), before);
	}

	// The search box: the text is part of the order number or of the customer's name (any case), or, when it looks like
	// a phone number, part of the customer's phone. % and _ are escaped so they match themselves.
	static Specification<Order> matches(String text) {
		String pattern = "%" + escapeLike(text.toLowerCase(Locale.ROOT)) + "%";
		String phone = phoneFragment(text);
		return (root, query, builder) -> {
			var byNumber = builder.like(builder.lower(root.get("orderNo")), pattern, ESCAPE);
			var byName = builder.like(builder.lower(root.get("customer").get("fullName")), pattern, ESCAPE);
			if (phone == null) {
				return builder.or(byNumber, byName);
			}
			var byPhone = builder.like(root.get("customer").get("phone"), "%" + phone + "%");
			return builder.or(byNumber, byName, byPhone);
		};
	}

	// Phones are stored as 94771234567. A person types 0771234567, 077 123 4567 or +94 77 123 4567, or a piece of one.
	// Only text that is nothing but digits (after spaces, dashes, dots, brackets and a leading + are dropped) counts as a
	// phone, so "ORD-0001" is not searched as one. A leading 0 is the local form of the country code and is dropped.
	static String phoneFragment(String text) {
		String typed = text.trim();
		if (typed.startsWith("+")) {
			typed = typed.substring(1);
		}
		String digits = typed.replaceAll("[\\s().-]", "");
		if (!digits.matches("\\d{3,}")) {
			return null;
		}
		return digits.startsWith("0") ? digits.substring(1) : digits;
	}

	private static String escapeLike(String text) {
		return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
	}

}
