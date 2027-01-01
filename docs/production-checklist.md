# Release checks

- Verify the Git remote, reviewed SHA, protected previews and production-only secrets. Run npm ci, npm run typecheck, npm run lint, npm test, npm run e2e, npm run build and node scripts/check-production.mjs. Use isolated fictional browser data. Vitest runs embedded PostgreSQL policy tests.
- Compare [schema requirements](database.md) with the target. Verify backups and compatibility. Obtain separate authorization before applying missing SQL in filename order. Never replay an existing dashboard migration blindly.
- Check disabled registration, two verified members, recovery email and logout. Verify anonymous redirects, private API denial, no-store, noindex, secure cookies and outsider denial. Check both themes on phones and desktop.
- Test member-only notes, gifts, private drafts, notifications, image upload, thumbnail generation, playback ranges, quotas and cleanup against isolated staging. Never publish test gifts to real partners.
- Check the Vercel deployment SHA, permanent alias, CI result, function errors and pool saturation. Avoid logging or exporting private payloads. Record any unverified checks.
