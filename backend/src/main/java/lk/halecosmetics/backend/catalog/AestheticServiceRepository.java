package lk.halecosmetics.backend.catalog;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AestheticServiceRepository extends JpaRepository<AestheticService, Long> {

	List<AestheticService> findAllByOrderByIdAsc();

	List<AestheticService> findByActiveTrueOrderByIdAsc();

	List<AestheticService> findByActiveTrueAndKindOrderByIdAsc(ServiceKind kind);

	Optional<AestheticService> findByIdAndActiveTrue(Long id);

}
