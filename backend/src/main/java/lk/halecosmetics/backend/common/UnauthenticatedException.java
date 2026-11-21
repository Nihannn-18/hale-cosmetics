package lk.halecosmetics.backend.common;

// Thrown when someone is not logged in or their login details are wrong. Becomes 401 UNAUTHENTICATED.
public class UnauthenticatedException extends RuntimeException {

	public UnauthenticatedException(String message) {
		super(message);
	}

}
