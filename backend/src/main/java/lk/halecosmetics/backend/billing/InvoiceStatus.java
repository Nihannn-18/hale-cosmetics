package lk.halecosmetics.backend.billing;

// The words match the CHECK constraint on invoices.status and the lifecycle in the specification: Unpaid, Partially paid, Paid,
// and Void. The status is worked out from the payments (rule R4), so it is stored but never set by hand, except to void.
public enum InvoiceStatus {
	UNPAID, PARTIALLY_PAID, PAID, VOID
}
