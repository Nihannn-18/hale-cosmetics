package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

import jakarta.persistence.EntityManagerFactory;

// Guards against the "N+1 queries" mistake: listing materials with their suppliers and last purchases must not run one extra query per material.
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class MaterialQueryCountTests extends AdminInventoryTestBase {

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private long queriesToList(String path) throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		statistics.clear();
		assertThat(ownerGet(path).status()).isEqualTo(200);
		return statistics.getPrepareStatementCount();
	}

	private int added = 0;

	private void addMaterialsWithSuppliers(int count) throws Exception {
		for (int index = 0; index < count; index++) {
			added++;
			long supplier = createSupplier("Zz Test Count Supplier " + added);
			long material = createMaterial("Zz Test Count Material " + added, java.util.Map.of("supplierId", supplier, "lowStockThreshold", "1000"));
			buy(material, java.util.Map.of());
			buy(material, java.util.Map.of("purchaseDate", "2026-11-06"));
		}
	}

	@Test
	void listingMaterialsUsesTheSameNumberOfQueriesWhetherThereAreTwoOrTwelve() throws Exception {
		addMaterialsWithSuppliers(2);
		long few = queriesToList(MATERIALS);
		long fewLow = queriesToList(MATERIALS + "/low-stock");

		addMaterialsWithSuppliers(10);

		assertThat(queriesToList(MATERIALS)).isEqualTo(few);
		assertThat(queriesToList(MATERIALS + "/low-stock")).isEqualTo(fewLow);
		assertThat(few).isLessThanOrEqualTo(3);
	}
}
