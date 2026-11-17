package lk.halecosmetics.backend.common;

// The things that are rate limited, each counted on its own. LOOKUP is the public guest order lookup, QUOTE the cart's price check.
public enum RateRule {
	LOGIN, REGISTER, ORDER, LOOKUP, QUOTE
}
