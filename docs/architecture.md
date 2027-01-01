# Architecture

The root layout loads local Lora and DM Sans. Semantic CSS variables in app/globals.css define Ocean & Sunflowers. components/ui contains editable shadcn/ui primitives. components/navigation.tsx defines destinations. The desktop rail becomes a safe-area bottom bar at 900px.

The optional catch-all in app fetches a verified home before resolving private pages. Explicit login and reset routes take precedence. proxy.ts refreshes cookies. lib/server.ts verifies identity and membership, then reads the pair under RLS. app/actions.ts repeats authorization for every private mutation. lib/core.ts contains pure schemas and calendar arithmetic. Only the typed Home projection crosses the client boundary. No browser database client is required.

The clock starts from one server snapshot and refreshes every 30 seconds. The civil date in the home timezone is represented as UTC midnight for subtraction. Full months clamp to the last day of the target month and always use the original day as anchor. Day zero is the start date. Events include today after the first full interval. Before the configured start the counter remains zero.

Notes load in ordered batches of 100. Add cursor pagination before large histories. Future modules should own their queries and mutations, share the same membership check and add RLS tests. Media should use an authenticated signing service and private R2. A future PWA may cache versioned public shell assets only.

## Gift Studio

The existing private catch-all authenticates the home. components/gifts/studio.tsx loads a separate authorized snapshot through app/gift-actions.ts. The server-only lib/gift-server.ts resolves identity again per action and switches to isolated fixtures only in explicit development preview. lib/gifts.ts holds shared schemas and date conversion. No environment allowlist or Supabase client is bundled into the UI.

The database projects permitted gifts and its statement timestamp together. The UI uses elapsed monotonic time for display and refreshes the snapshot at the earliest visible deadline, every 30 seconds and on returning to the page. A zero countdown never grants access. The collection searches only that projection and renders six items per increment. The current two-person implementation reads the entire authorized collection including comments. Split details and add server pagination for larger archives.

The editor and opening dialog do not depend on the social feed. /visit/[id] reads the current authorized snapshot, validates the stored URL again and issues a no-store, no-referrer redirect. A GET never records an opening. The explicit unwrap action performs that mutation. No scheduler, queue, storage bucket, DNS lookup or website scraping is needed.

## Memories

The App Router serves /memories, /memories/upload and album routes inside the existing dashboard. Components call /api/media. lib/media-db.ts shares parameterized transactions between embedded PostgreSQL preview and a restricted server connection. lib/media-library.ts handles visibility and mutations. lib/media-upload.ts manages leases and publication. The processing and storage adapters own binary formats and object access. The shelf remains authoritative for gifts. See [media storage](media-storage.md).

## Timeline and profiles

The existing dashboard hosts the feed, profile timelines and notifications. app/api/timeline/route.ts accepts same-origin JSON commands validated in lib/timeline.ts. lib/timeline-server.ts uses scoped transactions from lib/media-db.ts. The client reuses the existing upload pipeline, viewer, face and gift cover components. Visible-tab polling checks only the latest published ID and unread count. See [Timeline design](timeline.md) and [notification delivery](notifications.md).

## Interactive website gifts

The loopback coordinator, disposable Python inspector and isolated asset handler separate untrusted content from the application. See [hosting gates](gift-hosting.md).
