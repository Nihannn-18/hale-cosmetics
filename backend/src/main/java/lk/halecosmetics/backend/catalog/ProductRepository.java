package lk.halecosmetics.backend.catalog;

import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ProductRepository extends JpaRepository<Product, Long>, JpaSpecificationExecutor<Product> {

	// The entity graph loads each product's category in the same query, so building the response
	// does not trigger one extra query per product.
	@Override
	@EntityGraph(attributePaths = "category")
	Page<Product> findAll(Specification<Product> specification, Pageable pageable);

	@EntityGraph(attributePaths = "category")
	Optional<Product> findByIdAndActiveTrue(Long id);

	@EntityGraph(attributePaths = "category")
	Optional<Product> findWithCategoryById(Long id);

}
