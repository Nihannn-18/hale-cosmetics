package lk.halecosmetics.backend.catalog;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CategoryRepository extends JpaRepository<Category, Long> {

	List<Category> findAllByOrderBySortOrderAscIdAsc();

	Optional<Category> findByNameIgnoreCase(String name);

}
