package lk.halecosmetics.backend.reports;

import static org.assertj.core.api.Assertions.assertThat;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

import jakarta.persistence.EntityManagerFactory;

// The summary is five counts, so it costs a handful of queries however much the shop holds.
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class SummaryQueryCountTests extends SummaryTestBase {

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private long queries() throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		statistics.clear();
		assertThat(ownerGet(SUMMARY).status()).isEqualTo(200);
		return statistics.getPrepareStatementCount();
	}

	@Test
	void costsTheSameNumberOfQueriesWhetherTheShopIsQuietOrBusy() throws Exception {
		long quiet = queries();

		for (int index = 0; index < 15; index++) {
			long invoice = invoiceFor(order("PLACED", "450.00", item("Alpha Arbutin Serum", "2000.00", 2), item("Pimple Care Cream", "3000.00", 1)));
			pay(invoice, "CASH", "100.00");
			appointment(customer(), "REQUESTED", "CONSULTATION", null);
			appointmentAt(customer(), "CONFIRMED", colomboAt(0, 6, 0).plusMinutes(index * 40L), 30);
			material("Zz Test Count Material " + index, "1", "10", true);
		}

		assertThat(queries()).isEqualTo(quiet);
		assertThat(quiet).isLessThanOrEqualTo(6);
	}

}
