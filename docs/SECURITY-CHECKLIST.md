# Security and legal readiness checklist

## Implemented in this branch
- Site-wide entrance/hover transitions with prefers-reduced-motion support.
- Browser-local language, theme, and font preferences.
- Cookie notice and separate Cookie / personal-data policy routes.
- Standard browser security headers (nosniff, frame denial, strict referrer policy, HSTS, restricted permissions).
- Explicit deny policies and revoked direct table grants for visitor-level page view/like records.
- Private implementation schema for narrow SECURITY DEFINER RPC implementations, with public SECURITY INVOKER wrappers.
- Public organizer profile rows are visible only when that organizer has a published page.

## Must be completed before collecting personal data from Russian citizens
1. The connected Supabase database currently reports region eu-central-1 (Frankfurt, Germany). This is outside the Russian Federation. Move primary collection, recording, systematization, storage, and retrieval of Russian citizens' personal data to an appropriately configured database located in Russia, then verify every copy, backup, log, and processor.
2. Identify the real data operator. Replace all placeholders in /privacy and /cookies with the operator's legal name, address, contact details, purposes, legal bases, retention periods, and processor information.
3. Review notification requirements and submit the required notice to Roskomnadzor before processing, unless a documented statutory exception applies.
4. Sign and review processor agreements with hosting, database, email, analytics, and support providers. Assess cross-border transfer separately.
5. For public profile fields and public posts, implement and retain a separate, granular consent to personal-data dissemination where Article 10.1 of 152-FZ applies. Do not treat signup or a public/private toggle as a blanket consent.
6. Enable Supabase leaked-password protection in Auth settings and configure an appropriate password policy / MFA.
7. Replace the in-memory comment rate limiter with a shared distributed limiter (for example Redis or an edge rate limit), add monitoring and incident response, and verify backups and recovery.
8. Review dependency audit output and update vulnerable packages; keep lockfiles pinned.
9. Run a documented security test: anonymous vs authenticated access, cross-account IDOR attempts, storage path traversal, upload content validation, XSS payloads in comments/profile text, CSRF, brute-force and rate-limit tests.

## Important
A policy page or a security header does not make an application legally compliant or guarantee that a data leak is impossible. The current EU database location is a blocker for claiming compliance with the Russian primary-database localization rule for Russian citizens' personal data.
