# Deployment checklist

No deployment is required for local review.

- Obtain approval before hosting, provisioning resources or incurring costs. Use a private Git repository and separate staging and production Supabase projects. Apply reviewed migrations and verify backups first.
- For a future Vercel project select the Next.js preset and Node 24. Use npm ci and npm run build. Configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and APP_URL per environment. APP_URL must be the exact HTTPS origin. Omit CHAPTER_PREVIEW. Never share production values with preview deployments.
- Restrict preview access. Use synthetic staging identities. Configure Auth redirects and template per database.md. Verify outgoing mail, rate limits and revocation. Check private response headers, anonymous redirects and isolation with two users and an outsider. Test mobile sign-out and password recovery.
- Keep logs free of tokens, emails and note bodies. Monitor failures without capturing request bodies. Retain a known working build and use backward-compatible migrations for rollback.
- Cloudflare is optional. Bypass shared caching for all private routes. Future media and gift delivery need scoped Worker bindings and separate private R2 buckets. See gift-studio.md.
