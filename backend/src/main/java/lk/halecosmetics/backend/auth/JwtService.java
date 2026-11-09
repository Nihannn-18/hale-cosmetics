package lk.halecosmetics.backend.auth;

import java.time.Duration;
import java.time.Instant;

import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

// Makes the signed token that goes in the login cookie. It holds only the user id (subject) and the role.
@Service
public class JwtService {

	private final JwtEncoder encoder;
	private final AuthProperties properties;

	public JwtService(JwtEncoder encoder, AuthProperties properties) {
		this.encoder = encoder;
		this.properties = properties;
	}

	// How long a login lasts: short for the owner, longer for customers.
	public Duration lifetimeFor(Role role) {
		return role == Role.OWNER ? properties.ownerSessionLifetime() : properties.customerSessionLifetime();
	}

	public String issue(Long userId, Role role, Duration lifetime) {
		Instant now = Instant.now();
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.subject(String.valueOf(userId))
				.claim("role", role.name())
				.issuedAt(now)
				.expiresAt(now.plus(lifetime))
				.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
		return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
	}

}
