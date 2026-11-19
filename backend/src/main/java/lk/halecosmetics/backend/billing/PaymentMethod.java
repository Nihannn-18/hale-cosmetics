package lk.halecosmetics.backend.billing;

// The two ways a customer pays in v1: there is no card or online payment (CLAUDE.md, scope).
public enum PaymentMethod {
	CASH, BANK_TRANSFER
}
