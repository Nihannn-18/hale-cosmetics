package lk.halecosmetics.backend.catalog;

import java.nio.file.Path;
import java.time.Duration;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

// Serves the saved photos at /media/... for anyone, read-only. File names are random and never change, so browsers
// may keep a photo for a year. Spring refuses paths that climb out of the folder (..).
@Configuration
@EnableConfigurationProperties(ImageProperties.class)
class MediaConfig implements WebMvcConfigurer {

	private final ImageProperties properties;

	MediaConfig(ImageProperties properties) {
		this.properties = properties;
	}

	@Override
	public void addResourceHandlers(ResourceHandlerRegistry registry) {
		String location = Path.of(properties.directory()).toAbsolutePath().normalize().toUri().toString();
		registry.addResourceHandler("/media/**")
				.addResourceLocations(location.endsWith("/") ? location : location + "/")
				.setCacheControl(CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable());
	}

}
