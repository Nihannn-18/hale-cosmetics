## What and why

<!-- One or two sentences: what changes, and why. Link the requirement (for example C3 or A7) if there is one. -->

## Checklist

- [ ] Branched from `development` and this PR targets `development` (only a finished phase goes `development` → `main`)
- [ ] Tests added or updated; for a business rule (R1 to R7) the failing test came first
- [ ] Schema changes are a new Flyway migration; no merged migration was edited
- [ ] No secrets, `.env` or `local.properties` committed
- [ ] UI changes checked at 360 px width
- [ ] CI is green: Backend tests, Frontend build, Repo rules
