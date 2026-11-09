package lk.halecosmetics.backend.catalog;

import java.math.BigDecimal;

public record ServiceResponse(
		Long id,
		String name,
		String description,
		BigDecimal price,
		int durationMinutes,
		ServiceKind kind) {

	static ServiceResponse from(AestheticService service) {
		return new ServiceResponse(
				service.getId(),
				service.getName(),
				service.getDescription(),
				service.getPrice(),
				service.getDurationMinutes(),
				service.getKind());
	}

}
