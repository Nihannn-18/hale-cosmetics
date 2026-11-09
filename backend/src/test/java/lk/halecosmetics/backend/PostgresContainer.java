package lk.halecosmetics.backend;

import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.postgresql.PostgreSQLContainer;

public interface PostgresContainer {

	@ServiceConnection
	PostgreSQLContainer POSTGRES = new PostgreSQLContainer("postgres:17");

}
