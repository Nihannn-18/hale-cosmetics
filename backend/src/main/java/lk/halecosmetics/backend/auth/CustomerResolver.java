package lk.halecosmetics.backend.auth;

import java.util.Optional;

import org.springframework.stereotype.Service;

import lk.halecosmetics.backend.common.Normalise;
import lk.halecosmetics.backend.common.UnauthenticatedException;

// Who a request is from: the one place that decides which customer record an order or an appointment belongs to, so
// ordering and booking can never disagree. Callers run it inside their own transaction, so a refused request leaves no
// half-saved guest behind.
@Service
public class CustomerResolver {

	private final CustomerRepository customers;
	private final UserRepository users;

	public CustomerResolver(CustomerRepository customers, UserRepository users) {
		this.customers = customers;
		this.users = users;
	}

	// A logged-in, switched-on account acts as its own customer record. Anyone else (no login, the owner, or an account
	// that was switched off after it logged in) acts as a guest, so this is empty for them.
	public Optional<Customer> accountCustomer(Long userId) {
		if (userId == null) {
			return Optional.empty();
		}
		return users.findById(userId).filter(User::isEnabled).flatMap(user -> customers.findByUserId(user.getId()));
	}

	// A returning guest is the guest record with the same phone AND the same email (after normalising both). Only guest
	// records match, never an account's, so nobody can add orders or bookings to someone's account by typing their details.
	public Customer guest(ContactDetails details) {
		String phone = Normalise.phone(details.phone());
		String email = Normalise.email(details.email());
		return customers.findFirstByEmailIgnoreCaseAndPhoneAndUserIdIsNullOrderByIdAsc(email, phone)
				.orElseGet(() -> customers.save(Customer.guest(details.fullName(), phone, email)));
	}

	// The logged-in customer's record. An account switched off after it logged in must stop working, as it does for
	// GET /auth/me, so that is a 401 here; an account with no customer record simply has nothing of its own.
	public Optional<Customer> loggedInCustomer(Long userId) {
		User user = users.findById(userId).filter(User::isEnabled)
				.orElseThrow(() -> new UnauthenticatedException("You need to log in to do that."));
		return customers.findByUserId(user.getId());
	}

}
