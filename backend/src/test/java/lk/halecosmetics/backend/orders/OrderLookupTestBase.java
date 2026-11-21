package lk.halecosmetics.backend.orders;

import org.springframework.boot.test.context.SpringBootTest;

// One shared test configuration for the lookup tests (both classes inherit it, so Spring starts one application for
// them): the bank details are explicitly "nothing", the delivery fee is Rs. 450 (so a delivery order's total differs
// from its subtotal), the guest lookup limit is out of the way so a
// test can look orders up as often as it needs, and Hibernate counts its queries so a test can check that a list does
// not run one query per order.
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
		"hale.delivery.flat-fee=450", "hale.bank.name=", "hale.bank.account-name=", "hale.bank.account-number=",
		"hale.rate-limit.lookup-per-minute=100", "spring.jpa.properties.hibernate.generate_statistics=true" })
abstract class OrderLookupTestBase extends OrderTestBase {
}
