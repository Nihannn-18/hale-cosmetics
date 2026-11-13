package lk.halecosmetics.backend.common;

// The things that are rate limited, each counted on its own. Looking up a guest order joins with the lookup endpoint.
public enum RateRule {
	LOGIN, REGISTER, ORDER
}
