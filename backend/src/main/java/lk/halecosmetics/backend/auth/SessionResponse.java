package lk.halecosmetics.backend.auth;

// Who is logged in. Returned by login and by GET /auth/me. customerId and fullName are null for the owner.
public record SessionResponse(Long userId, Role role, String email, Long customerId, String fullName) {
}
