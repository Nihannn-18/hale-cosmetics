package lk.halecosmetics.backend.common;

// The request is fine but clashes with the current state of things. Becomes 409 with the given code, for example
// EMAIL_TAKEN (an account with that email exists). Later rules reuse it: INVALID_STATUS_TRANSITION, APPOINTMENT_CLASH...
public class ConflictException extends RuntimeException {

	private final String code;

	public ConflictException(String code, String message) {
		super(message);
		this.code = code;
	}

	public String getCode() {
		return code;
	}

}
