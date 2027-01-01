# Moon & Bloom

[Production](https://moon-bloom.vercel.app) · [Vercel workflow](docs/vercel.md) · [Release checks](docs/production-checklist.md) · [Rollback](docs/rollback.md)

Every moment with you is another page worth keeping.

A two-person journal built with Next.js App Router, React, strict TypeScript, Tailwind CSS, local shadcn/ui components, Lucide, Motion, Zod and Supabase. Keep this repository private.

## Run locally

Use Node 24 LTS and npm. Run `npm ci`, then `npm run preview`. Open http://127.0.0.1:3188/login and select **Explore fictional preview**. This loopback-only development command blanks both Supabase variables. Fictional edits use sessionStorage in the current tab. Signing out clears them. Never enter personal information in preview.

For real SSR integration use a dedicated development Supabase project with synthetic users. Follow [database setup](docs/database.md), copy .env.example to .env.local and set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and APP_URL (http://127.0.0.1:3000). Keep CHAPTER_PREVIEW=0. Run `npm run dev`. Do not point local development at personal data.

## Checks

Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run e2e`, then `npm run build`. Playwright starts preview automatically. Windows uses installed Edge. Elsewhere install Chromium with `npx playwright install chromium`. PW_CHANNEL overrides the channel. Tests write representative screenshots to docs/screens. Vitest runs a disposable PostgreSQL database with simulated Supabase auth roles and identity. Live email delivery and SSR token rotation require separate staging checks.

## Guide

- [Architecture](docs/architecture.md) and [security](docs/security.md)
- [Gift Studio](docs/gift-studio.md), [roadmap](docs/roadmap.md) and [deployment](docs/deployment.md)
- [Desktop login](docs/screens/login-1440.png) and [home](docs/screens/home-1440.png)
- [Mobile login](docs/screens/login-390.png) and [home](docs/screens/home-390.png)

After a successful build run `node scripts/check-production.mjs` to verify the production server ignores preview access even with a fictional cookie. This check uses loopback port 3191 and blanks Supabase configuration.

TypeScript 6 and ESLint 9 match the installed Next.js lint plugins' peer ranges. Recheck those ranges when upgrading the toolchain.

## Phase 2 · Gift Studio

Open /gifts or use Create Gift on Home. Choose a cover, add an approved HTTPS website, wrap the gift and review delivery. Preview uses example.com only. Enter through the fictional preview button for a fresh collection. Gift state lives in development server memory per login and may reset on restart. Notes and profile edits remain tab-local.

For a Supabase environment, apply the forward migration and configure both hostname lists in [database setup](docs/database.md#gift-studio). Set GIFT_ALLOWED_HOSTS only on the server. Empty lists disable external destinations. Keep .env.example free of actual project values before sharing. The journal can delay discovery of a link. A publicly deployed website remains public.

See [Gift Studio](docs/gift-studio.md) for the workflow and [screenshots](docs/screens). Run the production isolation check after building. All automated tests run with synthetic data.

## Phase 3 · Our Memories

Open /memories in fictional preview for photos, videos, albums, comments, favorites and Recently Deleted. Try /memories/upload with synthetic files. Settings shows storage. Profile supports square portraits. Customize gift covers on a saved gift. Preview stores media on the temporary local server, isolated by login.

Read the [R2 setup guide](docs/cloudflare-r2-setup.md), [storage lifecycle](docs/media-storage.md), [processing requirements](docs/media-processing.md) and [screenshot index](docs/screens/media/README.md). No provider is needed for preview.

## Phase 4 · Our Timeline

Open /timeline for posts, photos, delivered gifts, reactions and threaded replies. /timeline/drafts and /timeline/saved belong to the signed-in partner. /notifications tracks activity. Uploads become shared Memories immediately, including uploads made while drafting. See [Timeline](docs/timeline.md), [notifications](docs/notifications.md) and [desktop and mobile screenshots](docs/screens/timeline/README.md).

## Interactive website gifts

Run npm run preview with Python 3.14 to try the fictional garden ZIP. See the [upload guide](docs/gift-website-guide.md). See [hosting gates](docs/gift-hosting.md).
