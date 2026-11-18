package lk.halecosmetics.backend.inventory;

import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SupplierRepository extends JpaRepository<Supplier, Long> {

	// Two suppliers cannot share a name in any case; the database has a unique index on lower(name) as the backstop.
	Optional<Supplier> findByNameIgnoreCase(String name);

}
