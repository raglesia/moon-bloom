# Chapter 18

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
