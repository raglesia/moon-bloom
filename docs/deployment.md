# Deployment checklist

No deployment is required for local review.

- Obtain approval before hosting, provisioning resources or incurring costs. Use a private Git repository and separate staging and production Supabase projects. Apply reviewed migrations and verify backups first.
- For a future Vercel project select the Next.js preset and Node 24. Use npm ci and npm run build. Configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and APP_URL per environment. APP_URL must be the exact HTTPS origin. Omit CHAPTER_PREVIEW. Never share production values with preview deployments.
- Restrict preview access. Use synthetic staging identities. Configure Auth redirects and template per database.md. Verify outgoing mail, rate limits and revocation. Check private response headers, anonymous redirects and isolation with two users and an outsider. Test mobile sign-out and password recovery.
- Keep logs free of tokens, emails and note bodies. Monitor failures without capturing request bodies. Retain a known working build and use backward-compatible migrations for rollback.
- Cloudflare is optional for fictional preview. Bypass shared caching for all private routes. Private media requires R2. Keep future gift archives in a separate bucket. See gift-studio.md.

## Phase 3 gate

Follow [R2 setup](cloudflare-r2-setup.md) and [processing](media-processing.md). Use separate staging identities, database and bucket. Require verified TLS, correct reverse proxy Host, HTTPS, streaming Range responses, no shared cache, explicit CORS and cleanup scheduling. Use a long-running Node runtime with bounded processing resources. Verify a real signed PUT, expiry, quota races across two connections, rejected bytes, post-deletion denial, orphan cleanup and backup recovery before release. Repeat Gift Studio staging with scheduled private covers and host revocation. Run the production isolation script after building. Never deploy fictional mode.

## Phase 4 gate

Run the [Timeline migration](database.md) on an isolated staging clone after Phase 3. Use a dedicated staging R2 bucket with exact origins. Check both accounts and an outsider through real Supabase SSR, the restricted TLS pooler and the application. Test simultaneous edits, pin races, actor isolation across pooled connections, expiry, revoked memberships and production preview denial. Verify draft isolation, real media authorization, removed references, gift release timing and notification read state in two browsers. Repeat the [Phase 3 checks](media-verification.md), recovery email, export and restore. Check keyboard and camera behavior on physical phones. No new external service is required.
