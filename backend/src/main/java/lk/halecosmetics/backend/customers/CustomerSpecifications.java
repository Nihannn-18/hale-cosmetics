package lk.halecosmetics.backend.customers;

import java.util.ArrayList;
import java.util.List;

import org.springframework.data.jpa.domain.Specification;

import jakarta.persistence.criteria.Predicate;
import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.common.SearchText;

// The directory's search box as a query piece.
final class CustomerSpecifications {

	private CustomerSpecifications() {
	}

	// The text is part of the name or the email (any case) or, when it looks like a phone number, part of the phone. A customer with
	// no email simply does not match on it (a null never matches a pattern).
	static Specification<Customer> matches(String text) {
		String pattern = SearchText.likePattern(text);
		String phone = SearchText.phoneFragment(text);
		return (root, query, builder) -> {
			List<Predicate> anyOf = new ArrayList<>();
			anyOf.add(builder.like(builder.lower(root.get("fullName")), pattern, SearchText.LIKE_ESCAPE));
			anyOf.add(builder.like(builder.lower(root.get("email")), pattern, SearchText.LIKE_ESCAPE));
			if (phone != null) {
				anyOf.add(builder.like(root.get("phone"), "%" + phone + "%"));
			}
			return builder.or(anyOf.toArray(new Predicate[0]));
		};
	}

}
