package lk.halecosmetics.backend.common;

import java.math.BigDecimal;

import org.springframework.boot.jackson.autoconfigure.JsonMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.fasterxml.jackson.annotation.JsonFormat;

@Configuration
public class JsonConfig {

	// Money is sent as a string with its two decimals ("2000.00") so JavaScript never rounds it.
	@Bean
	JsonMapperBuilderCustomizer moneyAsString() {
		return builder -> builder.withConfigOverride(BigDecimal.class,
				override -> override.setFormat(JsonFormat.Value.forShape(JsonFormat.Shape.STRING)));
	}

}
