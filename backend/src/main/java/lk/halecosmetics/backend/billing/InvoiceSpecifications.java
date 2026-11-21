package lk.halecosmetics.backend.billing;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

import org.springframework.data.jpa.domain.Specification;

import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import lk.halecosmetics.backend.common.SearchText;

// Small query pieces the invoice history combines, depending on which filters the request has.
final class InvoiceSpecifications {

	private InvoiceSpecifications() {
	}

	static Specification<Invoice> hasStatus(InvoiceStatus status) {
		return (root, query, builder) -> builder.equal(root.get("status"), status);
	}

	// From this issue date on (the day itself included).
	static Specification<Invoice> issuedFrom(LocalDate from) {
		return (root, query, builder) -> builder.greaterThanOrEqualTo(root.get("issueDate"), from);
	}

	// Up to this issue date (the day itself included).
	static Specification<Invoice> issuedUntil(LocalDate to) {
		return (root, query, builder) -> builder.lessThanOrEqualTo(root.get("issueDate"), to);
	}

	// The search box: the text is part of the invoice number, the customer's name, or the reference of the order or booking
	// (any case), or, when it looks like a phone number, part of the customer's phone.
	static Specification<Invoice> matches(String text) {
		String pattern = SearchText.likePattern(text);
		String phone = SearchText.phoneFragment(text);
		return (root, query, builder) -> {
			var customer = root.join("customer", JoinType.INNER);
			var order = root.join("order", JoinType.LEFT);
			var appointment = root.join("appointment", JoinType.LEFT);
			List<Predicate> anyOf = new ArrayList<>();
			anyOf.add(builder.like(builder.lower(root.get("invoiceNo")), pattern, SearchText.LIKE_ESCAPE));
			anyOf.add(builder.like(builder.lower(customer.get("fullName")), pattern, SearchText.LIKE_ESCAPE));
			anyOf.add(builder.like(builder.lower(order.get("orderNo")), pattern, SearchText.LIKE_ESCAPE));
			anyOf.add(builder.like(builder.lower(appointment.get("refNo")), pattern, SearchText.LIKE_ESCAPE));
			if (phone != null) {
				anyOf.add(builder.like(customer.get("phone"), "%" + phone + "%"));
			}
			return builder.or(anyOf.toArray(new Predicate[0]));
		};
	}

}
