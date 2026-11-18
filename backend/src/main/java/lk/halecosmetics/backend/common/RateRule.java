package lk.halecosmetics.backend.common;

// The things that are rate limited, each counted on its own. LOOKUP is the public guest lookup of an order or a booking,
// QUOTE the cart's price check, BOOKING a request for an appointment.
public enum RateRule {
	LOGIN, REGISTER, ORDER, LOOKUP, QUOTE, BOOKING
}
