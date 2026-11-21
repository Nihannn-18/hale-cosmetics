package lk.halecosmetics.backend.auth;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerRepository extends JpaRepository<Customer, Long> {

	Optional<Customer> findByUserId(Long userId);

	// The guest record a new account may take over: same email AND same phone, and not yet owned by an account.
	Optional<Customer> findFirstByEmailIgnoreCaseAndPhoneAndUserIdIsNullOrderByIdAsc(String email, String phone);

}
