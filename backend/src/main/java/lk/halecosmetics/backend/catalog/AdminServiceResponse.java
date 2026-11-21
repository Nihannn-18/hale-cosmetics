package lk.halecosmetics.backend.catalog;

import java.math.BigDecimal;

public record AdminServiceResponse(Long id, String name, String description, BigDecimal price, int durationMinutes,
		ServiceKind kind, boolean active) {

	static AdminServiceResponse from(AestheticService service) {
		return new AdminServiceResponse(service.getId(), service.getName(), service.getDescription(),
				service.getPrice(), service.getDurationMinutes(), service.getKind(), service.isActive());
	}

}
