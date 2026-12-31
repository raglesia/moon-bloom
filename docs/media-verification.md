# Phase 3 verification

## Local coverage

- tests/db.test.ts applies the full migration sequence to disposable PostgreSQL with simulated auth roles. It checks the private schema, grants, foreign keys and RLS alongside the earlier policy tests.
- tests/media.test.ts runs the media service on embedded PostgreSQL with in-memory objects. It covers invalid bytes, upload claims, competing reservations, personal interactions, album rights, unauthorized writes, pagination, avatar ownership, expiry and a simulated deletion failure followed by retry. PGlite serializes transactions.
- tests/media-signing.test.ts uses the AWS SDK offline with synthetic credentials. It checks the quarantine path, signed headers and 900-second lifetime. This cannot prove that Cloudflare accepts a PUT.
- e2e/media.spec.ts exercises the fictional dashboard, gallery, viewer, video playback, byte ranges, upload batch, album creation, portrait changes and cover access. See [screenshots](screens/media/README.md). Device widths are desktop browser emulation.
- scripts/check-production.mjs starts a local production server without Supabase variables. It tests the fictional flag and cookie against protected routes and media access.

## Before releasing

Use a separate staging project, a separate private bucket and synthetic files. Keep gifts private until explicitly authorized.

1. Run the new migration after the existing ones. Verify the restricted database login can execute require_member and media queries but cannot edit public profiles, relationships or gifts. Try direct API access with anonymous, member and outsider identities.
2. Test the bucket preflight from approved and unapproved origins. Attempt an expired PUT, wrong key, size mismatch and token replay. Check late writes disappear under the quarantine lifecycle and cannot replace approved objects.
3. Use independent database connections for competing uploads close to quota. Interrupt a large transfer and a processor. Reconcile reservations, retained trash and every variant after scheduled cleanup. Restore a backup into isolation.
4. Confirm avatar ownership, album contribution, cross-session favorites and deletion denial on both accounts. Test HEIC rejection, representative phone MP4, MOV, WebM and rotated video. Inspect actual playback seeking, resource peaks and download behavior on target phones.
5. Repeat the Gift Studio checklist around statement-time delivery, hidden and wrapped gifts, simultaneous opens, host revocation and private covers. Check email recovery, SSR refresh and revocation separately. Do not use real recipient delivery as a test.
