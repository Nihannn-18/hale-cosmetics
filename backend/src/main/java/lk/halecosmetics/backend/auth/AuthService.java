package lk.halecosmetics.backend.auth;

import java.time.Duration;
import java.util.Optional;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.common.Normalise;
import lk.halecosmetics.backend.common.UnauthenticatedException;

@Service
@Transactional(readOnly = true)
public class AuthService {

	// Every failed login says exactly this, so an attacker cannot tell a wrong password from an unknown email.
	private static final String LOGIN_FAILED = "Email or password is incorrect.";

	public record LoginResult(String token, Duration lifetime, SessionResponse session) {
	}

	private final UserRepository users;
	private final CustomerRepository customers;
	private final PasswordEncoder passwordEncoder;
	private final JwtService jwtService;
	// A real hash that matches no password. Checking against it when the email is unknown makes that answer
	// take as long as a wrong password, so response time does not reveal which emails have accounts.
	private final String unknownUserHash;

	public AuthService(UserRepository users, CustomerRepository customers, PasswordEncoder passwordEncoder,
			JwtService jwtService) {
		this.users = users;
		this.customers = customers;
		this.passwordEncoder = passwordEncoder;
		this.jwtService = jwtService;
		this.unknownUserHash = passwordEncoder.encode("a password nobody has");
	}

	public LoginResult login(String email, String password) {
		Optional<User> found = users.findByEmailIgnoreCase(Normalise.email(email));
		String hash = found.map(User::getPasswordHash).orElse(unknownUserHash);
		boolean passwordMatches = passwordEncoder.matches(password, hash);
		if (found.isEmpty() || !passwordMatches || !found.get().isEnabled()) {
			throw new UnauthenticatedException(LOGIN_FAILED);
		}

		User user = found.get();
		Duration lifetime = jwtService.lifetimeFor(user.getRole());
		String token = jwtService.issue(user.getId(), user.getRole(), lifetime);
		return new LoginResult(token, lifetime, sessionFor(user));
	}

	// Makes a customer account and logs them in. If a guest record with the same email AND the same phone exists
	// (someone who ordered before without an account), the account takes that record over so their history is
	// theirs. Email alone or phone alone is not enough: nobody can claim another person's orders by knowing one
	// of the two. Everything happens in one transaction, so a failure leaves nothing half-made.
	@Transactional
	public LoginResult register(String fullName, String email, String phone, String password) {
		String normalisedEmail = Normalise.email(email);
		String normalisedPhone = Normalise.phone(phone);
		if (normalisedPhone == null) {
			throw new InvalidRequestException("phone", "Enter a Sri Lankan phone number, for example 077 123 4567.");
		}
		if (users.findByEmailIgnoreCase(normalisedEmail).isPresent()) {
			throw emailTaken();
		}

		User user;
		try {
			// saveAndFlush sends the INSERT now, so the database's unique index on lower(email) settles a race
			// between two people registering the same email at the same moment.
			user = users.saveAndFlush(new User(normalisedEmail, passwordEncoder.encode(password), Role.CUSTOMER));
		}
		catch (DataIntegrityViolationException exception) {
			throw emailTaken();
		}

		Customer customer = customers
				.findFirstByEmailIgnoreCaseAndPhoneAndUserIdIsNullOrderByIdAsc(normalisedEmail, normalisedPhone)
				.orElseGet(() -> Customer.guest(fullName.trim(), normalisedPhone, normalisedEmail));
		customer.linkToUser(user.getId(), fullName.trim());
		customers.save(customer);

		Duration lifetime = jwtService.lifetimeFor(Role.CUSTOMER);
		String token = jwtService.issue(user.getId(), Role.CUSTOMER, lifetime);
		return new LoginResult(token, lifetime, sessionFor(user));
	}

	private ConflictException emailTaken() {
		return new ConflictException("EMAIL_TAKEN", "An account with that email already exists. Try logging in instead.");
	}

	// The login cookie is valid for hours or days, so an account switched off since then must stop working here.
	public SessionResponse currentSession(Long userId) {
		User user = users.findById(userId).filter(User::isEnabled)
				.orElseThrow(() -> new UnauthenticatedException("You need to log in to do that."));
		return sessionFor(user);
	}

	private SessionResponse sessionFor(User user) {
		Optional<Customer> customer = customers.findByUserId(user.getId());
		return new SessionResponse(user.getId(), user.getRole(), user.getEmail(),
				customer.map(Customer::getId).orElse(null), customer.map(Customer::getFullName).orElse(null));
	}

}
