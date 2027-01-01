# Private R2 setup

Use a disposable staging project first. The preview runs with no provider account. Use only fictional data while testing.

1. In Cloudflare, select R2 Object Storage. Check plan terms and usage pricing before enabling it. Create a dedicated bucket for one environment. Leave the r2.dev URL and custom domains disabled. Do not connect a public Worker or CDN.
2. Under [R2 API tokens](https://developers.cloudflare.com/r2/api/tokens/), create an Object Read & Write token scoped to this bucket alone. Copy the S3 Access Key ID and Secret Access Key into the server secret store. Never put the token value or Global API Key in browser configuration.
3. In bucket settings, add a lifecycle rule for the prefix `quarantine/` to delete objects after one day. This also collects delayed PUTs and replays after cancellation or publication. Never apply that rule to approved prefixes.
4. In [CORS settings](https://developers.cloudflare.com/r2/buckets/cors/), replace the example with the exact application origin. Use a separate test bucket for localhost with origin `http://127.0.0.1:3000`. Do not add wildcards. Save the following JSON.

```json
[
  {
    "AllowedOrigins": ["https://app.example.com"],
    "AllowedMethods": ["PUT"],
    "AllowedHeaders": ["Content-Type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 300
  }
]
```

5. Copy the empty keys in .env.example into untracked .env.local for local provider testing. Keep CHAPTER_PREVIEW=0. Set R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY. Leave R2_ENDPOINT blank or use `https://<account-id>.r2.cloudflarestorage.com`. Only the standard endpoint is supported. Set APP_URL and the two Supabase variables for staging. Apply the migrations in order to that project. Set MEDIA_DATABASE_URL to its private PostgreSQL URL with verified TLS and no SSL downgrade options. Use the restricted role in [database setup](database.md). Supply the CA via NODE_EXTRA_CA_CERTS if required.
6. Configure [processing](media-processing.md) and MEDIA_CLEANUP_SECRET. Run `npm run dev`. Sign in as a test member. Upload a tiny synthetic photo. Expect a [presigned PUT](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) directly to quarantine and protected reads through /api/media. Verify preflight, mismatched headers and sizes, expiry, interrupted uploads, video seeking, two-account ownership, scheduled cover denial and actual deletion. Never share the network trace.
7. Configure the same variable names separately on the production server after staging passes. Keep preview off. Do not reuse keys, buckets, databases or test origins. Rotate credentials and revoke the old token after verifying access.

## Operations

Schedule a trusted runner every 15 minutes to POST `/api/media?cleanup=1` over HTTPS with an Authorization header containing Bearer and a random MEDIA_CLEANUP_SECRET of at least 32 characters. Keep secrets out of URLs and logs. Alert on non-200 responses or nonzero failed counts. The job processes batches of up to 50 expired uploads and 50 purges. Repeat until the backlog clears. Review bucket object counts, bytes and Class A/B operations against application usage. Configure provider billing alerts separately.

Back up the private schema and approved objects together using encrypted, access-controlled backups in a separate failure domain. Record a common snapshot time. Rehearse recovery in isolation, reconcile each variant with stored length and reapply deletions before reopening access. Restrict backup retention and include restored copies in deletion procedures.

## Interactive website gifts

Reserve separate quarantine and approved buckets per environment. Do not bind personal media to the gift reader. See [hosting gates](gift-hosting.md).
