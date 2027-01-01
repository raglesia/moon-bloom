import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";

const origin = "http://127.0.0.1:3191";
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3191"],
  {
    env: {
      ...process.env,
      NODE_ENV: "production",
      CHAPTER_PREVIEW: "1",
      GIFT_SITE_HOSTING: "local",
      SUPABASE_URL: "",
      SUPABASE_PUBLISHABLE_KEY: "",
    },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
try {
  let ready = false;
  server.stdout.on("data", (chunk) => {
    if (/ready/i.test(chunk.toString())) ready = true;
  });
  for (let i = 0; i < 150 && !ready && server.exitCode === null; i++)
    await delay(100);
  assert.ok(ready, "Production server failed to start");
  const opts = {
    headers: { cookie: "fiction=00000000-0000-4000-8000-000000000000" },
    redirect: "manual",
  };
  assert.ok(
    !(
      await fetch(
        origin + "/api/media?id=00000000-0000-4000-8000-000000000000",
        opts,
      )
    ).ok,
  );
  const timeline = await fetch(origin + "/api/timeline", {
    ...opts,
    method: "POST",
    headers: {
      ...opts.headers,
      origin: "https://127.0.0.1:3191",
      "content-type": "application/json",
    },
    body: JSON.stringify({ op: "feed" }),
  });
  assert.equal(timeline.status, 401);
  assert.match(timeline.headers.get("cache-control"), /no-store/);
  const login = await fetch(origin + "/login", opts);
  assert.equal(login.status, 200);
  assert.doesNotMatch(await login.text(), /Explore fictional preview/);
  for (const path of [
    "/",
    "/timeline",
    "/timeline/saved",
    "/timeline/drafts",
    "/notifications",
    "/profile/partner",
    "/settings",
    "/memories",
    "/memories/upload",
    "/memories/albums",
    "/notes",
    "/profile",
    "/gifts",
    "/gifts/new",
    "/gifts/00000000-0000-4000-8000-000000000000/experience",
    "/visit/00000000-0000-4000-8000-000000000000",
  ]) {
    const res = await fetch(origin + path, opts);
    assert.equal(res.status, 307);
    assert.equal(
      new URL(res.headers.get("location"), origin).pathname,
      "/login",
    );
    assert.match(res.headers.get("cache-control"), /no-store/);
    assert.match(res.headers.get("x-robots-tag"), /noindex/);
  }
  assert.equal(
    (await fetch(origin + "/api/gift-sites", { ...opts, method: "POST" }))
      .status,
    404,
  );
  console.log(
    "Production rejected preview flag and cookie on all protected routes tested.",
  );
} finally {
  if (server.exitCode === null) {
    const done = once(server, "exit");
    server.kill();
    await done;
  }
}
