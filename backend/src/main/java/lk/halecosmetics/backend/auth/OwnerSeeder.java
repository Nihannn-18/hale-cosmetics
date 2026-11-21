package lk.halecosmetics.backend.auth;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import lk.halecosmetics.backend.common.Normalise;

// Creates the owner's login the first time the backend starts, from OWNER_EMAIL and OWNER_PASSWORD. The password
// is never in the code or in Git. Once an owner exists this does nothing, so changing the variables later does not
// create a second owner or change the password.
@Component
class OwnerSeeder implements ApplicationRunner {

	private static final Logger log = LoggerFactory.getLogger(OwnerSeeder.class);
	private static final int MIN_PASSWORD_LENGTH = 10;

	private final UserRepository users;
	private final PasswordEncoder passwordEncoder;
	private final AuthProperties properties;

	OwnerSeeder(UserRepository users, PasswordEncoder passwordEncoder, AuthProperties properties) {
		this.users = users;
		this.passwordEncoder = passwordEncoder;
		this.properties = properties;
	}

	@Override
	public void run(ApplicationArguments args) {
		seed();
	}

	void seed() {
		if (users.existsByRole(Role.OWNER)) {
			return;
		}
		if (properties.ownerEmail() == null && properties.ownerPassword() == null) {
			log.warn("No owner account exists and OWNER_EMAIL / OWNER_PASSWORD are not set, so nobody can log in "
					+ "to the dashboard. Run `make setup`, then restart the backend.");
			return;
		}
		if (properties.ownerEmail() == null) {
			throw new IllegalStateException("OWNER_PASSWORD is set but OWNER_EMAIL is not. Set both, or run `make setup`.");
		}
		if (properties.ownerPassword() == null || properties.ownerPassword().length() < MIN_PASSWORD_LENGTH) {
			throw new IllegalStateException("OWNER_PASSWORD must be at least " + MIN_PASSWORD_LENGTH
					+ " characters. Set a longer one, or run `make setup`.");
		}

		users.save(new User(Normalise.email(properties.ownerEmail()), passwordEncoder.encode(properties.ownerPassword()),
				Role.OWNER));
		log.info("Created the owner account for {}.", Normalise.email(properties.ownerEmail()));
	}

}
