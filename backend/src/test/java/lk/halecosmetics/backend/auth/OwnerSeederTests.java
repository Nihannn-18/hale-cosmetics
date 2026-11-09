package lk.halecosmetics.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Duration;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.PostgresContainer;

// Each test runs in a transaction that is rolled back, so the owner rows made here never reach other tests, and the
// owners removed here come back. Only owners are removed, never every user: other test classes in the same run leave
// customer accounts (with customer records pointing at them) in the shared database, and deleting those would fail
// on the foreign key, depending on which class happened to run first.
@SpringBootTest
@ImportTestcontainers(PostgresContainer.class)
@Transactional
class OwnerSeederTests {

	@Autowired
	private UserRepository users;

	@Autowired
	private PasswordEncoder passwordEncoder;

	@Autowired
	private JdbcTemplate jdbc;

	@BeforeEach
	void noOwnersYet() {
		jdbc.update("DELETE FROM users WHERE role = 'OWNER'");
	}

	private long owners() {
		return jdbc.queryForObject("SELECT count(*) FROM users WHERE role = 'OWNER'", Long.class);
	}

	private OwnerSeeder seederFor(String email, String password) {
		AuthProperties properties = new AuthProperties("0123456789abcdef0123456789abcdef", Duration.ofHours(2),
				Duration.ofDays(7), true, null, "http://localhost:3000", email, password);
		return new OwnerSeeder(users, passwordEncoder, properties);
	}

	@Test
	void createsTheOwnerFromTheConfiguredEmailAndPassword() {
		seederFor("  Owner@Hale.Local ", "a-long-enough-password").seed();

		User owner = users.findByEmailIgnoreCase("owner@hale.local").orElseThrow();
		assertThat(owner.getRole()).isEqualTo(Role.OWNER);
		assertThat(owner.isEnabled()).isTrue();
		assertThat(owner.getPasswordHash()).isNotEqualTo("a-long-enough-password");
		assertThat(passwordEncoder.matches("a-long-enough-password", owner.getPasswordHash())).isTrue();
	}

	@Test
	void doesNothingWhenAnOwnerAlreadyExists() {
		seederFor("first@hale.local", "a-long-enough-password").seed();

		seederFor("second@hale.local", "another-long-password").seed();

		assertThat(owners()).isEqualTo(1);
		assertThat(users.findByEmailIgnoreCase("second@hale.local")).isEmpty();
	}

	@Test
	void doesNothingAndDoesNotFailWhenNoCredentialsAreConfigured() {
		seederFor(null, null).seed();

		assertThat(owners()).isZero();
	}

	@Test
	void refusesAPasswordShorterThanTenCharactersInsteadOfCreatingAWeakOwner() {
		assertThatThrownBy(() -> seederFor("owner@hale.local", "short").seed())
				.isInstanceOf(IllegalStateException.class).hasMessageContaining("OWNER_PASSWORD");
		assertThat(owners()).isZero();
	}

	@Test
	void refusesAPasswordWithoutAnEmail() {
		assertThatThrownBy(() -> seederFor(null, "a-long-enough-password").seed())
				.isInstanceOf(IllegalStateException.class).hasMessageContaining("OWNER_EMAIL");
	}

}
