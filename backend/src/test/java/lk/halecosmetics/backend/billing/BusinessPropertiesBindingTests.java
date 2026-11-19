package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;

// How the settings are read from the environment (BUSINESS_HOURS and the others), without starting the whole application: a small
// Spring context holding only these settings. It shows that a mistyped opening hours entry stops the start, which is the point of
// reading the hours when the settings are built.
class BusinessPropertiesBindingTests {

	@Configuration
	@EnableConfigurationProperties(BusinessProperties.class)
	static class Settings {
	}

	private final ApplicationContextRunner runner = new ApplicationContextRunner().withUserConfiguration(Settings.class);

	@Test
	void theHoursSettingIsReadFromHaleBusinessHours() {
		runner.withPropertyValues("hale.business.hours=Monday = 9.00 - 18.00 | Sunday = Closed").run(context -> {
			assertThat(context).hasNotFailed();
			assertThat(context.getBean(BusinessProperties.class).openingHours()).hasSize(2);
		});
	}

	@Test
	void aMistypedEntryStopsTheStartAndTheMessageNamesTheSettingAndTheEntry() {
		runner.withPropertyValues("hale.business.hours=Monday = 9.00 | Sunday Closed").run(context -> {
			assertThat(context).hasFailed();
			Throwable failure = context.getStartupFailure();
			StringBuilder messages = new StringBuilder();
			for (Throwable cause = failure; cause != null; cause = cause.getCause()) {
				messages.append(cause.getMessage()).append('\n');
			}
			assertThat(messages.toString()).contains("BUSINESS_HOURS").contains("Sunday Closed");
		});
	}

	@Test
	void withNothingSetTheStartIsFine() {
		runner.run(context -> {
			assertThat(context).hasNotFailed();
			assertThat(context.getBean(BusinessProperties.class).openingHours()).isEmpty();
		});
	}

}
