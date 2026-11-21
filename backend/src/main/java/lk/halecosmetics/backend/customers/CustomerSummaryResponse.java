package lk.halecosmetics.backend.customers;

import com.fasterxml.jackson.annotation.JsonInclude;

import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.booking.Eligibility;
import lk.halecosmetics.backend.booking.EligibilityReason;

// One row of the customer directory: the design's columns (customer, phone, orders, bookings, consultation) and what is needed to
// open the customer. `hasAccount` says whether the person registered; nothing about the account itself is shown. The email is left
// out when the customer gave none, and the reason when the customer may request a treatment.
public record CustomerSummaryResponse(
		Long id,
		String fullName,
		String phone,
		@JsonInclude(JsonInclude.Include.NON_NULL) String email,
		boolean hasAccount,
		int orderCount,
		int bookingCount,
		Brief eligibility) {

	// May this customer request a treatment (rule R1), and if not, why. The same answer the single endpoint gives, without the
	// record that decided it.
	public record Brief(boolean eligible, @JsonInclude(JsonInclude.Include.NON_NULL) EligibilityReason reason) {

		static Brief of(Eligibility eligibility) {
			return new Brief(eligibility.eligible(), eligibility.reason());
		}

	}

	static CustomerSummaryResponse from(Customer customer, long orders, long bookings, Eligibility eligibility) {
		return new CustomerSummaryResponse(customer.getId(), customer.getFullName(), customer.getPhone(), customer.getEmail(),
				customer.getUserId() != null, Math.toIntExact(orders), Math.toIntExact(bookings), Brief.of(eligibility));
	}

}
