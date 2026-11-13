package lk.halecosmetics.backend.orders;

// What the customer says they will pay with. It is a preference, not a payment: there is no gateway, and the owner
// records the money when it arrives. The words match the CHECK constraint on orders.payment_preference.
public enum PaymentPreference {
	CASH, BANK_TRANSFER
}
