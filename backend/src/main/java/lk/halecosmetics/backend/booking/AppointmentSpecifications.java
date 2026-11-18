package lk.halecosmetics.backend.booking;

import java.time.Instant;

import org.springframework.data.jpa.domain.Specification;

// Small query pieces the owner's inbox combines, depending on which filters the request has.
final class AppointmentSpecifications {

	private AppointmentSpecifications() {
	}

	static Specification<Appointment> hasStatus(AppointmentStatus status) {
		return (root, query, builder) -> builder.equal(root.get("status"), status);
	}

	static Specification<Appointment> hasType(AppointmentType type) {
		return (root, query, builder) -> builder.equal(root.get("type"), type);
	}

	// The time the customer asked for, from this moment on (the first instant of the first day).
	static Specification<Appointment> askedFrom(Instant from) {
		return (root, query, builder) -> builder.greaterThanOrEqualTo(root.get("requestedStart"), from);
	}

	// Before this moment (the first instant of the day AFTER the last day), so the last day is fully included.
	static Specification<Appointment> askedBefore(Instant before) {
		return (root, query, builder) -> builder.lessThan(root.get("requestedStart"), before);
	}

}
