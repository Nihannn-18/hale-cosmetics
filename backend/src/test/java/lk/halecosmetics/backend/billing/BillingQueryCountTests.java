package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.TestPropertySource;

import jakarta.persistence.EntityManagerFactory;

// Guards against the "N+1 queries" mistake: listing invoices with their customers, sources and payments must not run an extra
// query for each invoice, and reading one invoice costs the same however many lines and payments it has.
@TestPropertySource(properties = "spring.jpa.properties.hibernate.generate_statistics=true")
class BillingQueryCountTests extends AdminBillingTestBase {

	@Autowired
	private EntityManagerFactory entityManagerFactory;

	private int added = 0;

	private long queriesFor(String path) throws Exception {
		Statistics statistics = entityManagerFactory.unwrap(SessionFactory.class).getStatistics();
		statistics.clear();
		assertThat(ownerGet(path).status()).isEqualTo(200);
		return statistics.getPrepareStatementCount();
	}

	private long addInvoices(int count) throws Exception {
		long last = 0;
		for (int index = 0; index < count; index++) {
			added++;
			last = invoiceFor(order(customer("Zz Test Count Customer " + added), "CONFIRMED", "450.00", item("Alpha Arbutin Serum", "2000.00", 2),
					item("Pimple Care Cream", "3000.00", 1)));
			payment(last, "CASH", "100.00", "2026-11-20", null);
			payment(last, "BANK_TRANSFER", "200.00", "2026-11-21", "TXN");
		}
		return last;
	}

	@Test
	void listingInvoicesUsesTheSameNumberOfQueriesWhetherThereAreTwoOrTwelve() throws Exception {
		addInvoices(2);
		long few = queriesFor(INVOICES + "?q=Zz Test Count&size=100".replace(" ", "%20"));

		addInvoices(10);

		assertThat(queriesFor(INVOICES + "?q=Zz Test Count&size=100".replace(" ", "%20"))).isEqualTo(few);
		assertThat(few).isLessThanOrEqualTo(4);
	}

	@Test
	void readingOneInvoiceUsesTheSameNumberOfQueriesWhateverItHolds() throws Exception {
		long small = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));
		long big = invoiceFor(order("CONFIRMED", "450.00", item("A", "1.00", 1), item("B", "2.00", 1), item("C", "3.00", 1), item("D", "4.00", 1)));
		for (int index = 0; index < 5; index++) {
			payment(big, "CASH", "1.00", "2026-11-2" + index, null);
		}

		long one = queriesFor(INVOICES + "/" + small);
		long many = queriesFor(INVOICES + "/" + big);

		assertThat(many).isEqualTo(one);
		assertThat(many).isLessThanOrEqualTo(4);
	}
}
