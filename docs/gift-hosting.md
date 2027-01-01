# Interactive gift hosting

## Local boundary

Run npm run preview with Python 3.14. The preview launcher sets GIFT_SITE_HOSTING=local. Production rejects this flag and CHAPTER_PREVIEW. No hosted path is active on Vercel. See [author instructions](gift-website-guide.md).

The fictional cookie selects an in-memory shelf. Only synthetic builds belong here. The loopback API checks origin and ownership, reserves compressed bytes, limits concurrent work and releases on failure. It discards ZIP bytes after inspection. The validator receives ZIP bytes on stdin with a minimal environment, bounded time, memory and output. It checks archive headers, file types, normalized paths, declared and actual sizes, compression, CRC and entry point. It never extracts to disk or runs uploaded code. The coordinator verifies SHA-256. A Python audit hook is not an OS security boundary. Require a disposable unprivileged VM or container with no network, no secrets, read-only filesystem, strict CPU, memory and time limits before accepting untrusted input.

Each version has a separate random host on port 3195. A 30-second fragment ticket exchanges once for a five-minute path capability. Every file checks host, session, membership context, version and release state. Creator preview is separate. Scripts can see their own path. Never log URLs, bodies, headers or traces. Disable edge logs, analytics and error reporting. Sandbox and CSP restrict resources and parent access. They cannot prevent all self-navigation or deceptive UI. No private app data enters the frame. Verify egress, browser history, referrer and navigation behavior before release.

Each fictional vault allows 240 MiB and three versions per gift. An unattached version expires after one hour. Cleanup runs on access. Deletion clears versions and grants. Set lower limits using the GIFT_SITE_ values in .env.example. No personal media allowance changes.

## Deployment gates

1. Keep hosting off. Obtain separate approval for staging infrastructure and database changes. Use separate staging and production accounts or credentials. Never reuse Memories or registry resources.
2. For each environment create private moon-bloom-gifts-ENV-quarantine and moon-bloom-gifts-ENV-approved buckets. Disable public URLs. Scope the upload signer to incoming objects only. Use short signed PUTs bound to a reservation and byte limit outside Vercel. Use separate quarantine reader, approved publisher and cleanup identities. Require immutable conditional writes. Expire quarantine objects and reconcile failed jobs, missing objects and orphan prefixes against committed manifests. Never delete referenced versions.
3. Review 202701030001_gift_websites.sql after Timeline. The migration adds private metadata, authorization routines and release-filtered gift alerts. It grants no website access by default. The existing external URL write RPC remains unchanged. Complete hosted gift persistence and read projection, calls to the reservation, publication and ticket routines, job queue, cleanup scheduler and production transport before enabling. Keep activation in the same transaction as the gift save. Recheck authenticated membership and statement time. Timeline stores only gift IDs.
4. Use hosting/publication.ts with a trusted coordinator outside Vercel and Workers. Bind hosting/authority.ts privately using a TLS-verified dedicated PostgreSQL role limited to schema usage and website_exchange and website_asset execution. Supply APP_ORIGIN and SITE_DOMAIN with an independent registrable domain, wildcard TLS and proxied DNS. Adapt hosting/wrangler.example.jsonc. Never share app cookies. Bind PUBLISHED to the private objectReader service with a dedicated approved-bucket Object Read token. The edge handler receives no bucket credentials. No real domains or keys ship here.
5. Run the repository checks and verify actual quarantine, interrupted jobs, concurrent quotas, immutable writes, role isolation, expiry, cache and log redaction, scheduled delivery, cross-browser mobile playback and cleanup in disposable staging. Test nested assets and fonts. The Worker and storage adapters have no live verification. A protected Vercel preview must retain hosting off.
6. Roll back by disabling grants and uploads, revoking sessions, disabling the isolated route and restoring the previous reviewed app build. Keep existing migrations and objects. Use a reviewed forward migration for notification trigger changes. Do not reset data.

## Cost planning

Local synthetic testing costs $0 in cloud services. Vercel Hobby can serve the app with direct uploads elsewhere. R2 Standard includes 10 GB-month per month subject to operation limits. Workers Free has 10 ms CPU per request. Measure per-asset verification before relying on it. Budget separately for a domain, bounded processing, database traffic and overages. A zero-cost production deployment is unproven.

[Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [R2 pricing](https://developers.cloudflare.com/r2/pricing/) · [Vercel limits](https://vercel.com/docs/functions/limitations)
