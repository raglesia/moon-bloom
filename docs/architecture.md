# Architecture

The root layout loads local Lora and DM Sans. Semantic CSS variables in app/globals.css define Ocean & Sunflowers. components/ui contains editable shadcn/ui primitives. components/navigation.tsx defines destinations. The desktop rail becomes a safe-area bottom bar at 900px.

The optional catch-all in app fetches a verified home before resolving private pages. Explicit login and reset routes take precedence. proxy.ts refreshes cookies. lib/server.ts verifies identity and membership, then reads the pair under RLS. app/actions.ts repeats authorization for every private mutation. lib/core.ts contains pure schemas and calendar arithmetic. Only the typed Home projection crosses the client boundary. No browser database client is required.

The clock starts from one server snapshot and refreshes every 30 seconds. The civil date in the home timezone is represented as UTC midnight for subtraction. Full months clamp to the last day of the target month and always use the original day as anchor. Day zero is the start date. Events include today after the first full interval. Before the configured start the counter remains zero.

Notes load in ordered batches of 100. Add cursor pagination before large histories. Future modules should own their queries and mutations, share the same membership check and add RLS tests. Media should use an authenticated signing service and private R2. A future PWA may cache versioned public shell assets only.
