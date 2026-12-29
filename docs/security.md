# Privacy and verification

Treat the two residents as separate identities. Never permit self-enrollment. RLS and restricted grants remain mandatory even for requests made outside the UI. Never add a service-role secret to this app. The publishable key alone conveys no membership.

Use [Supabase SSR](https://supabase.com/docs/guides/auth/server-side/nextjs) on the server. Cookies are HTTP-only, SameSite Lax and Secure in production. Use HTTPS. Keep origin checks on Server Actions. Serve private responses with private, no-store and noindex. Do not cache authenticated routes at a CDN. Indexing directives are only a privacy hint.

Use Auth rate limits, a strong password policy, email confirmation and a trusted SMTP sender. Set minimum password length to 12 or higher. Redact cookies, emails, form data and reset query strings from logs. Recovery verifies the one-time token on submission, then checks membership. Discard expired links. Sign out on shared devices. Avoid third-party scripts and analytics.

Preview requires development mode and an explicit flag. It cannot create a Supabase client. The fiction cookie conveys no authority in normal builds. Never expose a dev server to the internet.

Before release test both accounts, a third authenticated outsider and an anonymous session against staging. Verify direct REST reads and writes, revoked sessions, password reset, expired links, refresh, sign-out and browser back navigation. Verify protected pages and RSC requests never hit a shared cache. Confirm backups and practice restoring synthetic data. Review dependencies with npm audit.
