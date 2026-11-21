package lk.halecosmetics.backend.orders;

import org.springframework.boot.context.properties.ConfigurationProperties;

// Settings under "hale.bank": where a customer sends a bank transfer (BANK_NAME, BANK_ACCOUNT_NAME,
// BANK_ACCOUNT_NUMBER). They are blank until the owner confirms them, and real account numbers are never committed.
@ConfigurationProperties("hale.bank")
public record BankProperties(String name, String accountName, String accountNumber) {

	public BankProperties {
		name = trimmed(name);
		accountName = trimmed(accountName);
		accountNumber = trimmed(accountNumber);
	}

	// Shown only when all three are filled in; half a set of details would send a customer's money nowhere.
	public boolean isConfigured() {
		return name != null && accountName != null && accountNumber != null;
	}

	private static String trimmed(String value) {
		return value == null || value.isBlank() ? null : value.trim();
	}

}
