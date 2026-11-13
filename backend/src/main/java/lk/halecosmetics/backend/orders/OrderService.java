package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import jakarta.persistence.EntityManager;
import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.auth.CustomerRepository;
import lk.halecosmetics.backend.auth.User;
import lk.halecosmetics.backend.auth.UserRepository;
import lk.halecosmetics.backend.catalog.Product;
import lk.halecosmetics.backend.catalog.ProductRepository;
import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.common.Normalise;
import lk.halecosmetics.backend.common.NotFoundException;
import lk.halecosmetics.backend.common.PageResponse;
import lk.halecosmetics.backend.common.UnauthenticatedException;
import lk.halecosmetics.backend.orders.OrderResponse.BankTransferDetails;
import lk.halecosmetics.backend.orders.PlaceOrderRequest.CustomerDetails;
import lk.halecosmetics.backend.orders.PlaceOrderRequest.Line;

// The rules of placing an order live here, not in the controller. Everything the customer pays is worked out here from
// the stored catalogue (rule R7): the request carries only product ids and quantities.
@Service
public class OrderService {

	// One product can be ordered at most this many times in one order (after duplicate lines are merged).
	static final int MAX_QUANTITY_PER_PRODUCT = 20;

	private static final String NO_MATCH = "No order matches that reference and phone number.";

	private final OrderRepository orders;
	private final ProductRepository products;
	private final CustomerRepository customers;
	private final UserRepository users;
	private final DeliveryProperties delivery;
	private final BankProperties bank;
	private final EntityManager entityManager;

	public OrderService(OrderRepository orders, ProductRepository products, CustomerRepository customers,
			UserRepository users, DeliveryProperties delivery, BankProperties bank, EntityManager entityManager) {
		this.orders = orders;
		this.products = products;
		this.customers = customers;
		this.users = users;
		this.delivery = delivery;
		this.bank = bank;
		this.entityManager = entityManager;
	}

	// @Transactional makes everything in this method one all-or-nothing unit: the customer, the order and its lines
	// are saved together, and if anything throws (an unavailable product, say) the database changes are rolled back,
	// so a refused order leaves no half-saved customer behind. userId is the logged-in user, or null for a guest.
	@Transactional
	public OrderResponse place(PlaceOrderRequest request, Long userId) {
		if (request.fulfilmentType() == FulfilmentType.DELIVERY && request.deliveryAddress() == null) {
			throw new InvalidRequestException("deliveryAddress", "Enter the delivery address.");
		}
		Optional<Customer> account = accountCustomer(userId);
		if (account.isEmpty() && request.customer() == null) {
			throw new InvalidRequestException("customer", "Enter your name, phone number and email.");
		}

		Map<Long, Integer> quantities = mergeLines(request.items());
		Map<Long, Product> found = products.findAllById(quantities.keySet()).stream()
				.collect(Collectors.toMap(Product::getId, Function.identity()));
		requireAvailable(quantities, found);

		Customer customer = account.orElseGet(() -> guestCustomer(request.customer()));

		List<OrderItem> lines = new ArrayList<>();
		quantities.forEach((productId, quantity) -> lines.add(OrderItem.of(found.get(productId), quantity)));
		boolean delivering = request.fulfilmentType() == FulfilmentType.DELIVERY;
		Order order = Order.place(String.format("ORD-%06d", orders.nextOrderNumber()), customer,
				request.fulfilmentType(), delivering ? request.deliveryAddress() : null, request.paymentPreference(),
				request.notes(), delivering ? delivery.flatFee() : BigDecimal.ZERO.setScale(2), lines);
		orders.saveAndFlush(order);
		// created_at is filled in by the database, so read the saved row back to show the same time it stored.
		entityManager.refresh(order);

		return OrderResponse.from(order, bankDetailsFor(order));
	}

	// The same product on two lines becomes one line with the quantities added, in the order first seen.
	private Map<Long, Integer> mergeLines(List<Line> items) {
		Map<Long, Integer> quantities = new LinkedHashMap<>();
		for (Line line : items) {
			quantities.merge(line.productId(), line.quantity(), Integer::sum);
		}
		if (quantities.values().stream().anyMatch(quantity -> quantity > MAX_QUANTITY_PER_PRODUCT)) {
			throw new InvalidRequestException("items",
					"You can order at most " + MAX_QUANTITY_PER_PRODUCT + " of one product.");
		}
		return quantities;
	}

	// Every product must exist, be active and be in stock. A product that does not exist is reported the same way as
	// one that is sold out, so the answer never tells anyone which ids exist.
	private void requireAvailable(Map<Long, Integer> quantities, Map<Long, Product> found) {
		List<String> unavailable = new ArrayList<>();
		for (Long productId : quantities.keySet()) {
			Product product = found.get(productId);
			if (product == null) {
				unavailable.add("An item in your cart");
			}
			else if (!product.isActive() || !product.isInStock()) {
				unavailable.add(product.getName());
			}
		}
		if (!unavailable.isEmpty()) {
			String names = String.join(", ", unavailable);
			throw new ConflictException("PRODUCT_UNAVAILABLE",
					names + (unavailable.size() == 1 ? " is" : " are") + " not available right now.");
		}
	}

	// A logged-in, switched-on account orders as its own customer record. Anyone else (no login, the owner, or an
	// account that was switched off after it logged in) orders as a guest.
	private Optional<Customer> accountCustomer(Long userId) {
		if (userId == null) {
			return Optional.empty();
		}
		return users.findById(userId).filter(User::isEnabled)
				.flatMap(user -> customers.findByUserId(user.getId()));
	}

	// A returning guest is the guest record with the same phone AND the same email (after normalising both). Only guest
	// records match, never an account's, so nobody can add orders to someone's account by typing their details.
	private Customer guestCustomer(CustomerDetails details) {
		String phone = Normalise.phone(details.phone());
		String email = Normalise.email(details.email());
		return customers.findFirstByEmailIgnoreCaseAndPhoneAndUserIdIsNullOrderByIdAsc(email, phone)
				.orElseGet(() -> customers.save(Customer.guest(details.fullName(), phone, email)));
	}

	// The guest lookup. It needs the reference AND the phone, and every miss (no such order, a different phone, no phone,
	// a phone that is not a phone) gives the same answer, so nobody can find out which part was wrong.
	@Transactional(readOnly = true)
	public OrderResponse lookup(String orderNo, String phone) {
		String wantedPhone = Normalise.phone(phone);
		if (wantedPhone == null) {
			throw new NotFoundException(NO_MATCH);
		}
		return orders.findWithItemsByOrderNo(normalisedReference(orderNo))
				.filter(order -> wantedPhone.equals(order.getCustomer().getPhone()))
				.map(order -> OrderResponse.from(order, bankDetailsFor(order)))
				.orElseThrow(() -> new NotFoundException(NO_MATCH));
	}

	// A logged-in customer's own history, newest first. Only the orders of their own customer record.
	@Transactional(readOnly = true)
	public PageResponse<OrderSummaryResponse> myOrders(Long userId, int page, int size) {
		Sort newestFirst = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));
		Page<Order> found = loggedInCustomer(userId)
				.map(customer -> orders.findByCustomerId(customer.getId(), PageRequest.of(page, size, newestFirst)))
				.orElseGet(() -> Page.empty(PageRequest.of(page, size)));
		return PageResponse.from(found.map(OrderSummaryResponse::from));
	}

	// One of their own orders. Someone else's order is "not found", exactly like one that does not exist.
	@Transactional(readOnly = true)
	public OrderResponse myOrder(Long userId, String orderNo) {
		return loggedInCustomer(userId)
				.flatMap(customer -> orders.findWithItemsByOrderNoAndCustomerId(normalisedReference(orderNo),
						customer.getId()))
				.map(order -> OrderResponse.from(order, bankDetailsFor(order)))
				.orElseThrow(() -> new NotFoundException("We could not find that order."));
	}

	// The logged-in customer's record. An account switched off after it logged in must stop working, as it does for
	// GET /auth/me, so that is a 401 here; an account with no customer record simply has no orders.
	private Optional<Customer> loggedInCustomer(Long userId) {
		User user = users.findById(userId).filter(User::isEnabled)
				.orElseThrow(() -> new UnauthenticatedException("You need to log in to do that."));
		return customers.findByUserId(user.getId());
	}

	// People type the reference with spaces or in lower case: ord-000123 finds ORD-000123.
	private static String normalisedReference(String orderNo) {
		return orderNo == null ? "" : orderNo.trim().toUpperCase(Locale.ROOT);
	}

	private BankTransferDetails bankDetailsFor(Order order) {
		if (order.getPaymentPreference() != PaymentPreference.BANK_TRANSFER || !bank.isConfigured()) {
			return null;
		}
		return new BankTransferDetails(bank.name(), bank.accountName(), bank.accountNumber(),
				"Use " + order.getOrderNo() + " as the payment reference.");
	}

}
