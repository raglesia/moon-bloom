<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Moon & Bloom

Keep Vercel Hobby compatibility and the permanent https://moon-bloom.vercel.app domain. Use feature branches, protected previews and reviewed merges to main. Preserve production-only configuration. Never copy secrets to source, logs, CI or previews. Run the release checks in docs/production-checklist.md. Document forward migrations and rollback compatibility before release. Obtain separate approval before live database changes. Never reset production. Keep heavy video processing outside Vercel.

Build a private digital home for exactly two partners. Preserve the tagline “Every moment with you is another page worth keeping.” Keep the experience warm, personal and calm. Use Ocean & Sunflowers tokens in app/globals.css, Lora headings, DM Sans text, quiet original SVG accents and Lucide controls. Preserve dark and system themes, focus, touch targets, reduced motion and safe areas. Avoid generic stats grids.

Use strict TypeScript, App Router, local shadcn/ui, Tailwind, Zod and npm with the committed lockfile. Keep database access server-only. Reverify identity and membership for every private read and write. Maintain RLS, ownership, the two-slot invariant and private no-store responses. Never expose credentials, enable registration or allow preview in production. Use synthetic fixtures only. Never run uploaded HTML in this origin.

Read docs before changing module boundaries. Add forward SQL migrations and PostgreSQL tests for policy changes. Run typecheck, lint, Vitest, Playwright and production build. Inspect login and home at 320, 375, 390, 768, 1024, 1366 and 1440px. Keep future modules as working placeholders until scoped. Do not deploy or create paid resources without explicit approval.

## Gift Studio

Maintain /gifts, /gifts/new and the ID-based detail and edit pages before extending Memories or Timeline. Keep synthetic gift state on the preview server. Only the author sees drafts. Before release a recipient can see exactly id, theme, unlock_at and state for wrapped gifts. Hidden gifts must be absent. Use PostgreSQL statement time and recheck on delivery and website launch. Preserve one immutable opening per gift and one reaction per partner. Keep the host lists exact and synchronized. Never fetch gift URLs, expose app tokens, embed unreviewed content or execute gift archives. Run the gift privacy tests and inspect light, dark and mobile screenshots after UI changes.

## Our Memories

Keep /api/media server-only and no-store. Recheck identity, scoped membership and gift visibility. Preserve the private bloom schema, transactional reservations, quarantine and immutable approved keys. Keep illustration and initials fallbacks. Use synthetic fixtures, isolated preview and a separate staging bucket. Never log grants. Test variant authorization, range reads, interrupted processing, deletion, quota races and scheduled covers. Review docs/media-storage.md before changing storage.

## Our Timeline

Keep /api/timeline private and no-store. Verify the current session before binding transaction-local membership in bloom. Keep drafts and bookmarks owner-only. Never join raw gifts into API responses. Preserve the statement-time projection, comment tombstones, version checks, one pin per author and immediately shared upload disclosure. Run the PostgreSQL role tests and inspect Timeline at all seven widths. Read docs/timeline.md and docs/notifications.md before extending the feed.

## Interactive website gifts

Keep ZIP hosting local until separate security review. Use synthetic fixtures. Never log launch URLs or give uploaded code the application origin. See [hosting gates](docs/gift-hosting.md).
