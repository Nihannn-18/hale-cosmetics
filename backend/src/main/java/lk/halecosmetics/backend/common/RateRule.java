package lk.halecosmetics.backend.common;

// The things that are rate limited, each counted on its own. Order creation joins in phase 3.
public enum RateRule {
	LOGIN, REGISTER
}
