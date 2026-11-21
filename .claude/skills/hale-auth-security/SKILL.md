---
name: hale-auth-security
description: Use when working on login, registration, roles, sessions or cookies, CORS, rate limiting, passwords, secrets or any endpoint access rule in Hale Cosmetics (Spring Security backend and Next.js client).
---

# Hale authentication and security

## Design
- Roles: `OWNER` and `CUSTOMER`. Guests have no account and can still order and request consultations. Treatment requests need a logged-in customer.
- Passwords hashed with BCrypt. Never log or return password hashes.
- Login sets a JWT in an httpOnly, Secure, SameSite cookie. The frontend never reads or stores the token in JavaScript or localStorage.
- Frontend (www) and API (api) are subdomains of the same site so the cookie works; configure CORS to allow ONLY the site origin, with credentials.
- Because auth uses cookies, protect state-changing requests against CSRF (for example Spring's CookieCsrfTokenRepository or a required custom header). Do not simply disable CSRF.
- Define one `SecurityFilterChain`. Public: catalogue reads, guest order and booking creation, login, register. `/api/v1/admin/**` requires `OWNER`. `/api/v1/me/**` requires an authenticated customer. Add `@PreAuthorize` on service methods that must never be reachable by the wrong role.
- Rate limit login, registration and order creation (a filter or Bucket4j). Return generic login errors ("email or password is incorrect").
- Session or token lifetime: short for OWNER, with a clear logout.

## Privacy and data access
- Consultation notes are visible to the OWNER only.
- Guest order lookup requires BOTH the reference number and the phone number.
- Normalise phone and email on save so returning guests link to one customer record. A new account links to an existing guest record only when both the normalised email and phone match; otherwise it gets a fresh record.
- Never store card data. Store only name, phone, email, address and consultation notes.

## Secrets
- No real secrets in Git: no production or personal passwords, JWT signing keys, API keys or tokens in code, `application.properties`, `docker-compose.yml`, tests, CI files or the README.
- The one exception is the throwaway development database password `hale_dev_password`. It is a placeholder that is already committed in `application.properties`, `docker-compose.yml` (as the default) and `.env.example`, and it only protects an empty local database. Do not remove it (local setup depends on it), do not reuse it for anything real, and never add another password this way.
- Secrets come from environment variables, locally and when deployed. There is no `local.properties`. `.env` (git-ignored) holds local values and `.env.example` is the committed template. Docker Compose reads `.env`, and Spring imports it with an optional `spring.config.import` (plain `KEY=VALUE` lines, no quotes). A real environment variable still wins over the file.
- The owner account is created by a one-time seed that reads its password from an environment variable. Never hard-code credentials.
- If a secret is ever committed, rotate it; deleting the file does not remove it from Git history.

## Tests
Write tests for: wrong role gets 403, unauthenticated gets 401, guest lookup fails with only one of the two identifiers, cross-customer access to `/me/**` data is impossible, CORS rejects another origin.

Write 401 and 403 bodies directly, as JSON, in an `AuthenticationEntryPoint` and an `AccessDeniedHandler`, never with `response.sendError`. In a real server `sendError` starts an error dispatch to `/error`, which the deny-by-default rule turns into a 401. In phase 2 a token-less POST gave 403 in MockMvc but 401 over real HTTP, so test the 401, 403 and CSRF cases with a real-server test (`RANDOM_PORT`) as well as MockMvc.
