# Privacy and verification

Treat the two residents as separate identities. Never permit self-enrollment. RLS and restricted grants remain mandatory even for requests made outside the UI. Never add a service-role secret to this app. The publishable key alone conveys no membership.

Use [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/nextjs) on the server. Cookies are HTTP-only, SameSite Lax and Secure in production. Use HTTPS. Keep origin checks on Server Actions. Serve private responses with private, no-store and noindex. Do not cache authenticated routes at a CDN. Indexing directives are only a privacy hint.

Use Auth rate limits, a strong password policy, email confirmation and a trusted SMTP sender. Set minimum password length to 12 or higher. Redact cookies, emails, form data and reset query strings from logs. Recovery verifies the one-time token on submission, then checks membership. Discard expired links. Sign out on shared devices. Avoid third-party scripts and analytics.

Preview requires development mode and an explicit flag. It cannot create a Supabase client. The fiction cookie conveys no authority in normal builds. Never expose a dev server to the internet.

Before release test both accounts, a third authenticated outsider and an anonymous session against staging. Verify direct REST reads and writes, revoked sessions, password reset, expired links, refresh, sign-out and browser back navigation. Verify protected pages and RSC requests never hit a shared cache. Confirm backups and practice restoring synthetic data. Review dependencies with npm audit.

## Gift boundaries

Keep chapter_private outside exposed schemas. Review both the migration and the database grants after applying it. Authenticated API reads cannot retrieve any recipient gift row before release. The projected shelf returns only an opaque ID, wrapping theme, UTC deadline and locked state for visible surprises. Drafts and hidden schedules have no recipient projection. Do not log payloads or attach gift content to analytics, notifications, search indexes or shared caches.

Only approve HTTPS sites you control and have reviewed, including their redirects and DNS. Verify they resolve publicly and never point to private infrastructure. The application checks exact hostname syntax, rejects IP literals, local names, credentials and nonstandard ports, and performs no network probes. It cannot control later DNS changes, external redirects, tracking, content changes or a visitor sharing the URL. Keep app cookies host-only and use a separate origin. Do not put tokens or personal details into gift links. Never grant shared wildcard domains. Test with the lists empty to confirm fail-closed behavior.

## Media boundary

Treat the dedicated PostgreSQL login, cleanup bearer and scoped R2 key as server secrets. The login is trusted across the whole media schema. Restrict its network use. Only temporary quarantine PUT grants reach the browser. A grant can be reused for 15 minutes on that key. Delete late writes with the quarantine lifecycle. Reads are streamed with current authorization and no-store. Already transferred bytes and in-flight streams cannot be recalled. Cap request sizes and rates at ingress. Isolate native processing and redact request bodies, signed URLs, cookies, and media identifiers. See [access and cleanup](media-storage.md).

## Social feed

The backend role is trusted to bind identity. Never accept SQL, actor, recipient or home IDs as client identity. Authenticate every request, including polling, before setting transaction-local values. Enforce ownership in both queries and RLS. Post IDs are private locators, never access tokens. Treat all content as plain text. Redact request bodies and do not cache feeds. Keep notification payloads reference-only. Test revoked membership and scheduled gift boundaries across sessions. See [Timeline privacy](timeline.md).

## Interactive website gifts

Treat all uploaded JavaScript as hostile. Sandbox scripts without same-origin access. Keep grant paths out of diagnostics. See [hosting gates](gift-hosting.md).
