package lk.halecosmetics.backend.customers;

import static org.assertj.core.api.Assertions.assertThat;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

import jakarta.persistence.EntityManagerFactory;

// Guards against the "N+1 queries" mistake: listing customers with their counts and eligibility must not run extra queries for
// each customer, and reading one customer costs the same however many orders, bookings and records they have.
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class CustomerQueryCountTests extends CustomerTestBase {

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private int added = 0;

	private long queriesFor(String path) throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		statistics.clear();
		assertThat(ownerGet(path).status()).isEqualTo(200);
		return statistics.getPrepareStatementCount();
	}

	private long addCustomers(int count) {
		long last = 0;
		for (int index = 0; index < count; index++) {
			added++;
			last = person("Zz Test Count Person " + added);
			if (index % 2 == 0) {
				withAccount(last);
			}
			order(last, "COMPLETED", "450.00", item("Alpha Arbutin Serum", "2000.00", 2), item("Pimple Care Cream", "3000.00", 1));
			order(last, "PLACED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1));
			appointment(last, "REQUESTED", "TREATMENT", service("Zz Test Count Peel " + added, "1500.00", "TREATMENT"));
			record(last, "SUITABLE", 5);
			record(last, "FOLLOW_UP", 2);
		}
		return last;
	}

	@Test
	void listingCustomersUsesTheSameNumberOfQueriesWhetherThereAreTwoOrTwelve() throws Exception {
		addCustomers(2);
		long few = queriesFor(CUSTOMERS + "?q=" + encoded("Zz Test Count Person") + "&size=100");

		addCustomers(10);

		assertThat(queriesFor(CUSTOMERS + "?q=" + encoded("Zz Test Count Person") + "&size=100")).isEqualTo(few);
		assertThat(few).isLessThanOrEqualTo(5);
	}

	// With nobody on the page there is nothing to count and no record to read, so only the page itself (and its total) is asked for.
	@Test
	void aSearchThatFindsNobodyAsksOnlyForThePage() throws Exception {
		addCustomers(1);

		long nobody = queriesFor(CUSTOMERS + "?q=" + encoded("Zz Test Nobody Is Called This"));

		assertThat(nobody).isLessThanOrEqualTo(2);
	}

	@Test
	void readingOneCustomerUsesTheSameNumberOfQueriesWhateverTheyHold() throws Exception {
		long small = person("Zz Test Count Small");
		long big = addCustomers(1);
		for (int index = 0; index < 20; index++) {
			order(big, "COMPLETED", "0.00", item("A", "1.00", 1), item("B", "2.00", 1));
			appointment(big, "REQUESTED", "CONSULTATION", null);
			record(big, "SUITABLE", index + 10);
		}

		long one = queriesFor(CUSTOMERS + "/" + small);
		long many = queriesFor(CUSTOMERS + "/" + big);

		assertThat(many).isEqualTo(one);
		assertThat(many).isLessThanOrEqualTo(7);
	}

}
