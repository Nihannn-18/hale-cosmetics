package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

import jakarta.persistence.EntityManagerFactory;

// Guards against one query per material: the report and the comparison are grouped in the database, so they cost the same number of
// queries for two materials as for twelve.
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class ReportQueryCountTests extends ReportTestBase {

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private int added = 0;

	private long queriesFor(String path) throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		statistics.clear();
		assertThat(ownerGet(path).status()).isEqualTo(200);
		return statistics.getPrepareStatementCount();
	}

	private void addMaterialsWithPurchases(int count) throws Exception {
		for (int index = 0; index < count; index++) {
			added++;
			long material = createMaterial("Zz Test Report count " + added, Map.of());
			buyOn(material, "2025-02-10", "10.00");
			buyOn(material, "2025-03-10", "20.00");
		}
	}

	@Test
	void theReportUsesTheSameNumberOfQueriesWhetherThereAreTwoMaterialsOrTwelve() throws Exception {
		addMaterialsWithPurchases(2);
		long report = queriesFor(REPORT + "?month=2025-03");
		long comparison = queriesFor(COMPARE + "?from=2025-01&to=2025-03");

		addMaterialsWithPurchases(10);

		assertThat(queriesFor(REPORT + "?month=2025-03")).isEqualTo(report);
		assertThat(queriesFor(COMPARE + "?from=2025-01&to=2025-03")).isEqualTo(comparison);
		assertThat(report).isEqualTo(1);
		assertThat(comparison).isEqualTo(1);
	}
}
