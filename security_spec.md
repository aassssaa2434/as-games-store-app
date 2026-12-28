# Security Specification — AS Game Store

## Data Invariants
1. **Non-PII Public Storefront**: `/games/{gameId}` and `/stories/{storyId}` contain only public catalog items with zero personal emails, phone numbers, or addresses.
2. **Verified Admin-Only Writes**: Only a verified admin (`request.auth.token.email_verified == true` and email `chcpashrafe1990@gmail.com` or doc in `/admins/{uid}`) can create, update, or delete games and stories.
3. **Immutable Identity & Server Timestamps**: `ownerId` and `createdAt` cannot change after creation; `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
4. **Safe URL Enforcement**: Game download `link` must be empty or begin with `http://` or `https://` (`<= 500` chars), blocking `javascript:` / `data:` URLs.
5. **Strict Keys & Bounds**: Every create enforces `keys().hasAll(...) && keys().hasOnly(...)`; every update validates `isValid[Entity](incoming())` and `affectedKeys().hasOnly(...)`.
