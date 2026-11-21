package lk.halecosmetics.backend.orders;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Locale;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.common.NotFoundException;
import lk.halecosmetics.backend.common.PageResponse;

// The owner's side of orders: find them, read one, and move one along its lifecycle.
@Service
public class AdminOrderService {

	// The business day is the Colombo day: an order placed at 23:59 in Colombo belongs to that date, not the next.
	static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");

	private static final String INVALID_STATUS_TRANSITION = "INVALID_STATUS_TRANSITION";

	private final OrderRepository orders;

	public AdminOrderService(OrderRepository orders) {
		this.orders = orders;
	}

	@Transactional(readOnly = true)
	public PageResponse<AdminOrderSummaryResponse> list(OrderStatus status, String q, LocalDate from, LocalDate to,
			int page, int size) {
		if (from != null && to != null && to.isBefore(from)) {
			throw new InvalidRequestException("to", "The end date must not be before the start date.");
		}
		Specification<Order> filters = Specification.unrestricted();
		if (status != null) {
			filters = filters.and(OrderSpecifications.hasStatus(status));
		}
		if (q != null && !q.isBlank()) {
			filters = filters.and(OrderSpecifications.matches(q.trim()));
		}
		if (from != null) {
			filters = filters.and(OrderSpecifications.placedFrom(from.atStartOfDay(COLOMBO).toInstant()));
		}
		if (to != null) {
			filters = filters.and(OrderSpecifications.placedBefore(to.plusDays(1).atStartOfDay(COLOMBO).toInstant()));
		}
		Sort newestFirst = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
		Page<Order> found = orders.findAll(filters, PageRequest.of(page, size, newestFirst));
		return PageResponse.from(found.map(AdminOrderSummaryResponse::from));
	}

	@Transactional(readOnly = true)
	public AdminOrderResponse get(Long id) {
		return orders.findWithItemsById(id).map(AdminOrderResponse::from)
				.orElseThrow(() -> new NotFoundException("That order does not exist."));
	}

	// The order row is locked for the whole transaction (see OrderRepository.findForUpdateById), so the status that is
	// checked here is still the status when it is changed: two requests for the same move cannot both succeed.
	@Transactional
	public AdminOrderResponse changeStatus(Long id, OrderStatus target) {
		Order order = orders.findForUpdateById(id)
				.orElseThrow(() -> new NotFoundException("That order does not exist."));
		OrderStatus current = order.getStatus();
		if (target == current) {
			throw new ConflictException(INVALID_STATUS_TRANSITION, "The order is already " + current.label() + ".");
		}
		if (!current.canMoveTo(target, order.getFulfilmentType())) {
			throw new ConflictException(INVALID_STATUS_TRANSITION,
					"A " + order.getFulfilmentType().name().toLowerCase(Locale.ROOT) + " order that is " + current.label()
							+ " cannot be moved to " + target.label() + ".");
		}
		order.moveTo(target, Instant.now());
		return AdminOrderResponse.from(order);
	}

}
