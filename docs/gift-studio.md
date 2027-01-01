# Gift Studio design

## Phase 2 · External website gifts

Open Gifts and choose Create Gift. The recipient is always the other member. Enter a title, description, category, message, illustrated cover and optional occasion date. A draft needs only a title. Check the deployed HTTPS URL and preview the approved destination in a separate tab. Choose one of six wrapping designs, preview the reveal and choose delivery. Review the summary before submitting. Manage your own entries from the collection to edit, publish or delete them.

Schedule in the relationship timezone. The app converts local time to UTC and rejects ambiguous or nonexistent times. At the exact database deadline a published gift becomes available. Before then a wrapped gift shows a countdown and a hidden one is absent. The browser asks the server again at zero. No background job is required. Open Gift starts a presentation. Only Unwrap Gift by the recipient records first opening. Preview, replay, prefetch and website visits do not overwrite it.

Available gifts support a reaction per partner and comments up to 500 characters. Select an active reaction to remove it. Only comment authors can revise or delete their own text. Deleting the entire gift also deletes its discussion.

Approve exact hostnames using [database setup](database.md#gift-studio). External pages open separately with noopener and noreferrer. A website can still be accessed independently through its public address. External sites never use the embedded viewer. ZIP uploads are restricted to local fictional preview.

## Isolated ZIP hosting requirements

The following design is reserved for a later phase. Do not accept or execute archives yet.

## Storage and processing

Keep gift metadata, recipients, cover references, messages, publication state and unlock times in RLS-protected PostgreSQL. Store UTC instants derived from the couple’s timezone. Authorize uploads server-side. Issue short-lived, size-bound writes to opaque quarantine keys in private R2. No public bucket endpoint. Store covers separately and re-encode them before display.

Queue extraction in a disposable, network-denied process with no application credentials. Proposed limits per archive are 20 MiB compressed, 80 MiB expanded, 10 MiB per file, 500 files, depth 12 and 50:1 expansion. Bound CPU, time and memory. Check declared sizes and actual streamed bytes. Reject encrypted, nested and multipart archives, links, device nodes and unsupported compression. Normalize Unicode and separators. Reject absolute paths, drive prefixes, nulls, traversal, encoded separators, ambiguous names and duplicate normalized paths. Verify every resolved path stays under a fresh root. Never execute build steps or uploaded code.

Require a root index.html and a narrow static asset allowlist. Validate types, set MIME explicitly and send nosniff. Publish a manifest and immutable version only after all checks succeed. Clean up failed jobs and expire quarantine originals. Serve manifest entries only.

## Opening a gift

1. Reverify identity, relationship, recipient, published version and server time on the application server. Do this before disclosing protected metadata or bytes. Scheduled jobs may send reminders but cannot grant access.
2. Grant a one-use, short-lived launch capability for one version. Exchange it at a Cloudflare Worker on a unique random origin per gift version under a separate registrable domain. Scope access to that version, expire quickly, check revocation and unlock time per request and redact logs. Use short-lived path capabilities for subresources when third-party cookies are blocked. Treat every capability available to uploaded code as potentially copied. Never pass application cookies, Supabase credentials or private media grants.
3. The Worker has read-only access to published files. Return private no-store responses with no-referrer. Restrict frame ancestors to the application. Use an iframe with only sandbox allow-scripts. Omit same-origin, navigation, popups, downloads, form and storage permissions. Deny camera, microphone, location, payment and clipboard via Permissions Policy. Use restrictive CSP for scripts, styles and assets limited to this gift, deny connections, workers, nested frames, objects, forms and base changes. No parent bridge to private data. Keep gift opening animations, reactions and comments in the trusted parent.
4. Test sandbox behavior, browser isolation, access expiry, replay and schedule boundaries before launch. Untrusted scripts can present deceptive UI or attempt navigation. Never ask users for secrets inside gifts.

## External websites

Parse HTTPS URLs with a standard URL parser. Reject credentials, nonstandard ports, local names, private or reserved addresses and non-allowlisted hosts. Do not fetch arbitrary URLs on the server. If previews are later required, isolate egress and validate every DNS result and redirect. Default to a clearly labeled external link with noopener and noreferrer after unlock. Only embed explicitly reviewed providers that permit framing and work under the sandbox. Respect CSP and X-Frame-Options. Never proxy around a provider restriction. Third parties can observe visitors and public URLs cannot be made private by scheduling a link.

## Interactive website gifts

The local fictional workflow now supports an isolated static ZIP experience. See the [creator guide](gift-website-guide.md). External links remain the deployed option. See [hosting gates](gift-hosting.md).
