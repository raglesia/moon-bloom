# Our Timeline

Open /timeline to read shared posts. Use Share a Moment on Home or Create Post on mobile. The composer supports multiline plain text, emoji, moods, manually entered places, an occasion date, ordered attachments and one delivered gift. Use /timeline/saved for private bookmarks and /timeline/drafts to resume a saved draft. The post menu offers a private /timeline/{uuid} link. Both partners still need a current session and membership. The profile tabs are at /profile and /profile/partner.

## Data model

Apply [202701020001_timeline.sql](../supabase/migrations/202701020001_timeline.sql) after Phase 3 on PostgreSQL 15 or newer. Test on an isolated database first. The migration requires the existing bloom_backend group and public gifts and membership tables. No Data API exposure or realtime publication is needed. The restricted server login inherits the new grants. Keep every role credential outside source control.

The server verifies the session, rechecks membership under the relationship transaction lock and binds the actor and home as transaction-local settings. RLS restricts posts, media associations, comments, bookmarks, reactions and notifications. Only the server sets identity. Never issue the backend login to clients. Posts hold an optional gift foreign key and a pin flag with one partial unique index per author. A null publication timestamp means draft. Publication and its references commit together. UUIDs make create retries idempotent. Updates compare versions. Stale writers must reload. The browser keeps unsaved text in memory only.

The feed uses 10-row pages with a timestamp and UUID cursor. Pinned posts lead the first main page and are excluded from subsequent main pages. The other views sort by publication time or draft update time. Filter dates use the relationship timezone. Search is a literal, case-insensitive substring on authorized body text. It scans the matching relationship’s posts. Revisit full-text indexing if histories grow large. Reaction rows share one table, with a nullable comment reference and PostgreSQL NULLS NOT DISTINCT uniqueness. Comment branches load on demand, ten rows at a time. Removing a parent clears its body and preserves replies.

## Media and gifts

**Uploading from the composer immediately creates a shared memory.** Discarding the editor or keeping a draft does not retract the upload. Select existing memories to reuse their immutable assets. Publication rechecks relationship, purpose, deletion and processing status. Reads join only available memories. Removing a post removes references, leaving the original memories intact. Deleting a memory hides it even on old posts. Restoring it during retention makes it eligible again.

The narrow delivered function mirrors Gift Studio’s participant, draft and statement-time boundary. Only the gift ID is stored. The projection contains title, illustration number, occasion and sender relationship. Custom covers and Open Gift use the existing authorized paths. The composer never shares a gift automatically. An expired or removed reference cannot recover website URLs, messages or hidden previews.

## Development and release

Run `npm run preview` and choose Explore fictional preview. Per-login synthetic gifts are projected into embedded PostgreSQL for timeline queries. Production has no such projection table or fallback. The same database migration runs in preview and tests. Use `npm test` and `npm run e2e`. See [screenshots](screens/timeline/README.md).

Optional positive integer settings TIMELINE_TEXT_LIMIT, TIMELINE_MEDIA_LIMIT and TIMELINE_LOCATION_LIMIT can lower the defaults of 5000 characters, 10 assets and 120 characters. Comments allow 2000 characters. Keep the verified TLS database connection and private R2 configuration described in [media setup](cloudflare-r2-setup.md). Follow [deployment checks](deployment.md) before using real content.
