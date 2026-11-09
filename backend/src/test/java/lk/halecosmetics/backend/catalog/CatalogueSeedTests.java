package lk.halecosmetics.backend.catalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.context.ImportTestcontainers;
import org.springframework.jdbc.core.JdbcTemplate;

import lk.halecosmetics.backend.PostgresContainer;

// Pins the seeded catalogue to docs/01-specification.md section 11, so a provisional price or
// name cannot change by accident. The owner confirms these values before launch.
@SpringBootTest
@ImportTestcontainers(PostgresContainer.class)
class CatalogueSeedTests {

	private record Product(String name, String category, String price, String packaging) {
	}

	private record Service(String name, String kind, String price, int minutes) {
	}

	@Autowired
	private JdbcTemplate jdbc;

	@Test
	void categoriesFollowTheDocsOrder() {
		List<String> names = jdbc.queryForList("SELECT name FROM product_categories ORDER BY sort_order", String.class);

		assertThat(names).containsExactly("Serums", "Sun care", "Whitening", "Blemish care", "Soaps", "Hair", "Body");
	}

	@Test
	void productsMatchTheSpecificationCatalogue() {
		List<Product> products = jdbc.query(
				"""
						SELECT p.name, c.name AS category, p.price::text AS price, p.packaging_type
						FROM products p JOIN product_categories c ON c.id = p.category_id
						ORDER BY p.id
						""",
				(row, i) -> new Product(row.getString("name"), row.getString("category"), row.getString("price"),
						row.getString("packaging_type")));

		assertThat(products).containsExactly(
				new Product("Alpha Arbutin Serum", "Serums", "2000.00", "DROPPER"),
				new Product("Pimple Care Serum", "Serums", "2500.00", "DROPPER"),
				new Product("Rejuvenating Serum", "Serums", "2000.00", "DROPPER"),
				new Product("SPF Cream", "Sun care", "1750.00", "TUBE"),
				new Product("Sunscreen Serum", "Sun care", "2000.00", "DROPPER"),
				new Product("Whitening Face Cream", "Whitening", "1750.00", "JAR"),
				new Product("Whitening Body Butter", "Whitening", "4500.00", "JAR"),
				new Product("Coconut Body Butter", "Whitening", "4000.00", "JAR"),
				new Product("Pigmentation Cream", "Whitening", "3500.00", "JAR"),
				new Product("Pimple Care Cream", "Blemish care", "3000.00", "JAR"),
				new Product("Charcoal Soap", "Soaps", "1000.00", "SOAP"),
				new Product("Kojic Soap", "Soaps", "1500.00", "SOAP"),
				new Product("Herbal Hair Oil", "Hair", "1250.00", "OIL_BOTTLE"),
				new Product("Minoxidil Serum", "Hair", "4500.00", "DROPPER"),
				new Product("Stretch Mark Serum", "Body", "2250.00", "DROPPER"));
	}

	@Test
	void servicesMatchTheSpecificationAndTheDesignPlaceholders() {
		List<Service> services = jdbc.query(
				"SELECT name, kind, price::text AS price, duration_minutes FROM services ORDER BY id",
				(row, i) -> new Service(row.getString("name"), row.getString("kind"), row.getString("price"),
						row.getInt("duration_minutes")));

		assertThat(services).containsExactly(
				new Service("Consultation", "CONSULTATION", "2500.00", 30),
				new Service("Hydra Facial", "TREATMENT", "15000.00", 60),
				new Service("Facials", "TREATMENT", "7500.00", 45),
				new Service("Lip Blushing", "TREATMENT", "10000.00", 90));
	}

	@Test
	void everySeededProductAndServiceIsVisibleToCustomers() {
		assertThat(jdbc.queryForObject("SELECT count(*) FROM products WHERE active AND in_stock", Integer.class))
				.isEqualTo(15);
		assertThat(jdbc.queryForObject("SELECT count(*) FROM services WHERE active", Integer.class)).isEqualTo(4);
	}

	@Test
	void minoxidilSerumHasNeutralWordingAndNoUsageInstructions() {
		String description = jdbc.queryForObject("SELECT description FROM products WHERE name = 'Minoxidil Serum'",
				String.class);
		String howToUse = jdbc.queryForObject("SELECT how_to_use FROM products WHERE name = 'Minoxidil Serum'",
				String.class);

		assertThat(description).isEqualTo("Hair growth support. Please speak to us before using this product.");
		assertThat(howToUse).isNull();
	}

	@Test
	void sizesAreOnlySetWhereTheSpecificationGivesOne() {
		List<String> withSizes = jdbc.queryForList(
				"SELECT name || ': ' || size_label FROM products WHERE size_label IS NOT NULL ORDER BY id",
				String.class);

		assertThat(withSizes).containsExactly(
				"Alpha Arbutin Serum: 15 ml",
				"Pimple Care Serum: 15 ml",
				"Rejuvenating Serum: 15 ml",
				"SPF Cream: SPF 50 PA+++");
	}

}
