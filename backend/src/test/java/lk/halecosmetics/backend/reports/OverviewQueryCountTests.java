package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

import jakarta.persistence.EntityManagerFactory;

// Each of the overview's answers costs a handful of queries however much the shop holds, because every figure is worked out by the
// database and the lists are cut at five.
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class OverviewQueryCountTests extends OverviewTestBase {

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private long queries(String path) throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		statistics.clear();
		assertThat(ownerGet(OVERVIEW + path).status()).isEqualTo(200);
		return statistics.getPrepareStatementCount();
	}

	@Test
	void costsTheSameNumberOfQueriesWhetherTheShopIsQuietOrBusy() throws Exception {
		long attention = queries("/attention");
		long sales = queries("/sales");
		long best = queries("/best-sellers");
		long activity = queries("/activity");
		long status = queries("/order-status");

		for (int index = 0; index < 15; index++) {
			long invoice = invoiceFor(order("COMPLETED", "450.00", item("Alpha Arbutin Serum", "2000.00", 2), item("Pimple Care Cream", "3000.00", 1)));
			pay(invoice, "CASH", "100.00");
			appointment(customer(), "REQUESTED", "CONSULTATION", null);
			appointmentAt(customer(), "CONFIRMED", colomboAt(-60, 6, 0).plusMinutes(index * 40L), 30);
			anOrder("PLACED");
			anOrder("READY");
			treatment("COMPLETED", service("Zz Test Count Service " + index, "1500.00", "TREATMENT"));
			material("Zz Test Count Material " + index, "1", "10", true);
		}

		assertThat(queries("/attention")).isEqualTo(attention);
		assertThat(queries("/sales")).isEqualTo(sales);
		assertThat(queries("/best-sellers")).isEqualTo(best);
		assertThat(queries("/activity")).isEqualTo(activity);
		assertThat(queries("/order-status")).isEqualTo(status);
		assertThat(attention).isLessThanOrEqualTo(18);
		assertThat(sales).isLessThanOrEqualTo(4);
		assertThat(best).isLessThanOrEqualTo(1);
		assertThat(activity).isLessThanOrEqualTo(2);
		assertThat(status).isLessThanOrEqualTo(1);
	}

}
