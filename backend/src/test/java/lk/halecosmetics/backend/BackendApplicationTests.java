package lk.halecosmetics.backend;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;

@SpringBootTest
@ImportTestcontainers(PostgresContainer.class)
class BackendApplicationTests {

	@Test
	void contextLoads() {
	}

}
