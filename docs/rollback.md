# Rollback

Open [Deployments](https://vercel.com/raglesia/moon-bloom/deployments). Identify the last healthy production SHA and verify schema compatibility. Use Instant Rollback when available or redeploy that known-good revision with the correct production settings. Verify the permanent alias, login, anonymous denial and private API access. Check automatic promotion settings before resuming releases.

If the build fails, confirm the previous deployment still serves traffic. Inspect redacted logs. Revert the offending commit through a reviewed PR or ship a forward fix. Never force-push main, reset Supabase, purge R2 or assume code rollback reverses schema or secret changes. For the first deployment there is no previous release. Fix forward and repeat the release checks.
