package lk.halecosmetics.backend;

import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.postgresql.PostgreSQLContainer;

public interface PostgresContainer {

	// Spring keeps every distinct test configuration alive for the whole run, and each one holds its own pool of ten
	// database connections. A test class that needs its own settings (a delivery fee, bank details, a small rate
	// limit) therefore costs ten connections, and PostgreSQL's default of 100 ran out once there were enough of them
	// ("sorry, too many clients already"). This throwaway database simply allows more.
	@ServiceConnection
	PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17").withCommand("postgres", "-c",
			"max_connections=300");

}
