package lk.halecosmetics.backend.common;

import static org.assertj.core.api.Assertions.assertThat;

import javax.sql.DataSource;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;

import com.zaxxer.hikari.HikariDataSource;

import lk.halecosmetics.backend.PostgresContainer;

@SpringBootTest
@ImportTestcontainers(PostgresContainer.class)
class DatabaseConnectionTimeoutTests {

	// The frontend status check gives up after 3 seconds. When the database is unreachable the
	// health endpoint waits for this timeout before answering DOWN, so it must be shorter.
	private static final long FRONTEND_STATUS_CHECK_LIMIT_MS = 3000;

	@Autowired
	private DataSource dataSource;

	@Test
	void unreachableDatabaseFailsFastSoHealthAnswersWithinTheFrontendLimit() throws Exception {
		HikariDataSource pool = dataSource.unwrap(HikariDataSource.class);

		assertThat(pool.getConnectionTimeout()).isLessThan(FRONTEND_STATUS_CHECK_LIMIT_MS);
	}

}
