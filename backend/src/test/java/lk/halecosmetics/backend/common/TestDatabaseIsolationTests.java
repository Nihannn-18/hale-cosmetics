package lk.halecosmetics.backend.common;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.Statement;

import javax.sql.DataSource;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.core.env.Environment;

import lk.halecosmetics.backend.PostgresContainer;

@SpringBootTest
@ImportTestcontainers(PostgresContainer.class)
class TestDatabaseIsolationTests {

	@Autowired
	private DataSource dataSource;

	@Autowired
	private Environment environment;

	@Test
	void testsNeverUseTheDevelopmentDatabase() throws Exception {
		String developmentUrl = environment.getProperty("spring.datasource.url");

		try (Connection connection = dataSource.getConnection()) {
			assertThat(connection.getMetaData().getURL()).isNotEqualTo(developmentUrl);
		}
	}

	@Test
	void theThrowawayDatabaseIsBuiltByFlywayMigrations() throws Exception {
		try (Connection connection = dataSource.getConnection();
				Statement statement = connection.createStatement();
				ResultSet result = statement.executeQuery(
						"SELECT count(*) FROM flyway_schema_history WHERE success")) {
			result.next();

			assertThat(result.getInt(1)).isGreaterThanOrEqualTo(1);
		}
	}

}
