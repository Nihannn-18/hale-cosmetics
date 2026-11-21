package lk.halecosmetics.backend.billing;

import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.templatemode.TemplateMode;
import org.thymeleaf.templateresolver.ClassLoaderTemplateResolver;

// Wires billing's settings and its one template engine. Thymeleaf is used on its own (no Spring MVC views): the engine fills
// src/main/resources/invoice/invoice.html in with an invoice's figures and gives back well-formed XHTML for the PDF drawer.
@Configuration
@EnableConfigurationProperties(BusinessProperties.class)
class BillingConfig {

	@Bean
	TemplateEngine invoiceTemplateEngine() {
		ClassLoaderTemplateResolver resolver = new ClassLoaderTemplateResolver();
		resolver.setPrefix("invoice/");
		resolver.setSuffix(".html");
		// XML mode: the template must be well-formed, which the PDF drawer needs anyway, and every value is escaped as text.
		resolver.setTemplateMode(TemplateMode.XML);
		resolver.setCharacterEncoding("UTF-8");
		resolver.setCacheable(true);
		TemplateEngine engine = new TemplateEngine();
		engine.setTemplateResolver(resolver);
		return engine;
	}

}
