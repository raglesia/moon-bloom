# Hosting Moon & Bloom

[John / raglesia / moon-bloom](https://vercel.com/raglesia/moon-bloom) serves https://moon-bloom.vercel.app from raglesia/moon-bloom main. Keep the root at the repository root, Next.js automatic output, Node 24.x, npm ci and npm run build. Keep Standard Protection on previews and the production domain reachable through app login.

Push a feature branch, open a PR and inspect CI and the protected Vercel preview. Previews start without provider credentials. Use local fictional tests or separately approved staging services for private flows. Review changes and migrations before merging. Native Git integration builds main and assigns the production alias after success. CI only verifies code. It never deploys or receives secrets. Check the served SHA after merging. See [rollback](rollback.md) if a release fails.

## Initial release baseline

Commit ff4bd52 passed a clean install, local checks and production isolation. Both Vercel targets reached Ready. Anonymous GET /login returned 200 on production and redirected to Vercel authentication on Preview. Protected application pages redirected to /login. The initial GitHub Actions run was blocked before execution by an account billing restriction. Until runners resume, require local check results during review. Keep this initial release as a rollback candidate and recheck its schema compatibility before reuse.

Set Production only under Settings → Environment Variables. Use SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, APP_URL, GIFT_ALLOWED_HOSTS, MEDIA_DATABASE_URL, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, R2_ENDPOINT and MEDIA_CLEANUP_SECRET. Set MEDIA_PARALLEL=1 and MEDIA_VIDEO_UPLOADS=0. Other limits use the defaults in .env.example. Never set CHAPTER_PREVIEW. Redeploy after changing settings.

Set APP_URL and Supabase Site URL to https://moon-bloom.vercel.app and allow https://moon-bloom.vercel.app/reset exactly. Keep signup disabled. Open the default Supabase email in the browser that requested it. The server exchanges the returned PKCE code using the verifier cookie on password submission. The custom token hash template in [database setup](database.md) remains optional.

## Runtime

Set MEDIA_DATABASE_CA_PEM as a sensitive Production-only variable containing the trusted Supabase root certificate in multiline PEM format. Never paste a private key. Verify the certificate against the project's trusted CA before rotation. The server removes the local sslrootcert path in memory and verifies the certificate chain and database hostname. Local development can keep the existing verify-full URL with its ignored CA file. Redeploy after rotation and verify Memories and Timeline with a member account. No migration is needed. Rolling back to ff4bd52 or e8f8b0d restores the missing-file failure on Vercel. Prefer a forward fix.

The [Hobby function limits](https://vercel.com/docs/functions/limitations) include 2 GB of memory, one vCPU, 300 seconds and a standard 250 MB uncompressed bundle limit. Keep request bodies below 4.5 MB. Send signed PUTs directly to private R2. Stream authenticated downloads and byte ranges through Node. Keep Sharp external and limit image processing to one task per process. Separate instances may overlap. Database transactions and reservations enforce shared limits. The TLS Supabase pooler uses two connections per Vercel process with a 20-second idle timeout. Monitor aggregate connections.

Keep new video uploads disabled. Buffered video, temporary files and FFmpeg can exceed memory, writable scratch space or time. Use [a separate bounded processor](media-processing.md) with patched Linux binaries and durable job state before enabling new video on another host. Never depend on local persistence or work continuing after a response.

R2 public access stays disabled. Retain the one-day quarantine/ expiry rule. Production CORS is below. The existing local development origin can be removed once staging has its own bucket.

```json
[{"AllowedOrigins":["https://moon-bloom.vercel.app"],"AllowedMethods":["PUT"],"AllowedHeaders":["Content-Type"],"ExposeHeaders":["ETag"],"MaxAgeSeconds":300}]
```

The quarantine rule does not release database reservations. [Hobby cron](https://vercel.com/docs/cron-jobs/usage-and-pricing) cannot provide the required 15-minute interval. Use an approved private scheduler following [cleanup instructions](cloudflare-r2-setup.md#operations). Never put the bearer value in a URL or PR workflow. Verify backlog and failed counts. No scheduler is installed by this repository.

## Interactive website gifts

Keep GIFT_SITE_HOSTING off in preview and production. Never process archives inside a Vercel function. See [hosting gates](gift-hosting.md).
