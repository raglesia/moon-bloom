import "server-only";
import { spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { handle } from "../hosting/edge";
import { fictional } from "./fictional-gifts";
import { preview } from "./core";
import type { Version, Report } from "./website";
import { z } from "zod";
const M = 1024 ** 2;
function limit(name: string, n: number) {
  const v = Number(process.env["GIFT_SITE_" + name]);
  return Number.isSafeInteger(v) && v > 0 ? Math.min(v, n) : n;
}
const limits = [
  limit("ZIP_BYTES", 20 * M),
  limit("EXPANDED_BYTES", 80 * M),
  limit("FILE_BYTES", 10 * M),
  limit("FILES", 500),
  limit("DEPTH", 12),
  limit("RATIO", 50),
];
export const maxZip = limits[0];
const quota = limit("QUOTA_BYTES", 240 * M),
  historySize = limit("HISTORY", 3);
type Entry = {
  info: Version;
  files: Map<string, { mime: string; body: Uint8Array<ArrayBuffer> }>;
  host: string;
  bound: boolean;
  expires: number;
};
type Grant = {
  key: string;
  version: string;
  expires: number;
  preview: boolean;
  session: boolean;
};
type Vault = {
  entries: Map<string, Entry>;
  pending: Map<string, number>;
  sequence: Map<string, number>;
};
const g = globalThis as typeof globalThis & {
  sitePreview?: {
    vaults: Map<string, Vault>;
    grants: Map<string, Grant>;
    listener?: Promise<void>;
    processing: boolean;
  };
};
const state = (g.sitePreview ??= {
  vaults: new Map(),
  grants: new Map(),
  processing: false,
} as NonNullable<typeof g.sitePreview>);
const token = () => randomBytes(32).toString("hex");
export class SiteError extends Error {}
export function ensure(
  test: unknown,
  message = "This website is unavailable.",
): asserts test {
  if (!test) throw new SiteError(message);
}
function vault(key: string) {
  ensure(preview() && process.env.GIFT_SITE_HOSTING === "local");
  let v = state.vaults.get(key);
  if (!v) {
    ensure(
      state.vaults.size < 50,
      "Preview is full. Restart the local server.",
    );
    v = { entries: new Map(), pending: new Map(), sequence: new Map() };
    state.vaults.set(key, v);
  }
  return v;
}
function current(key: string, id: string) {
  return fictional(key).items.find((x) => x.id === id);
}
export function cleanup() {
  for (const [t, r] of state.grants)
    if (r.expires <= Date.now()) state.grants.delete(t);
  for (const [key, v] of state.vaults) {
    for (const [id, e] of v.entries)
      if (e.expires <= Date.now()) v.entries.delete(id);
    for (const gift of v.sequence.keys())
      if (![...v.entries.values()].some((e) => e.info.gift === gift))
        v.sequence.delete(gift);
    if (!v.entries.size && !v.pending.size) state.vaults.delete(key);
  }
}
export function report(key: string, gift?: string): Report {
  cleanup();
  const v = vault(key),
    all = [...v.entries.values()].map((e) => e.info);
  return {
    versions: all.filter((i) => i.gift === gift).reverse(),
    used: all.reduce((n, i) => n + i.size, 0),
    previous: all.filter((i) => !i.active).reduce((n, i) => n + i.size, 0),
    pending: [...v.pending.values()].reduce((a, b) => a + b, 0),
    quota,
    limit: historySize,
    max: maxZip,
  };
}
export function owned(key: string, gift: string) {
  const c = current(key, gift);
  ensure(!c || (c.state !== "locked" && c.author_id === "1"));
}
export function ready(key: string, gift: string, version: string) {
  owned(key, gift);
  const e = vault(key).entries.get(version);
  ensure(
    e && e.info.gift === gift && e.expires > Date.now(),
    "Select an approved version first.",
  );
  return e;
}
export function remove(key: string, gift: string, version: string) {
  const e = ready(key, gift, version);
  ensure(!e.info.active, "The active version cannot be deleted.");
  vault(key).entries.delete(version);
}
export function activate(
  key: string,
  gift: string,
  version?: string,
  deleted = false,
) {
  const v = vault(key);
  for (const [id, e] of v.entries)
    if (e.info.gift === gift) {
      if (deleted) {
        v.entries.delete(id);
        continue;
      }
      if (e.info.active || id === version) {
        e.bound = true;
        e.expires = Infinity;
      }
      e.info.active = id === version;
    }
  for (const [t, r] of state.grants)
    if (
      r.key === key &&
      (!v.entries.has(r.version) ||
        v.entries.get(r.version)?.info.gift === gift)
    )
      state.grants.delete(t);
}
const manifest = z.object({
  title: z.string(),
  warnings: z.array(z.string()),
  size: z.number(),
  files: z
    .array(
      z.object({
        path: z.string(),
        mime: z.string(),
        size: z.number(),
        sha256: z.string(),
        content: z.string(),
      }),
    )
    .max(limits[3]),
});
export async function parseZip(bytes: Buffer, signal: AbortSignal) {
  ensure(
    bytes.length > 0 && bytes.length <= maxZip,
    "Check the compressed ZIP size.",
  );
  const script = resolve("hosting/inspect_zip.py");
  const output = await new Promise<string>((ok, fail) => {
    const child = spawn(
      process.platform === "win32" ? "python.exe" : "python3",
      ["-I", "-S", script, ...limits.map(String)],
      {
        env: { NODE_ENV: "development", SystemRoot: process.env.SystemRoot },
        cwd: resolve("hosting"),
        windowsHide: true,
        timeout: 15000,
        signal,
        stdio: ["pipe", "pipe", "ignore"],
      },
    );
    let size = 0;
    const parts: Buffer[] = [];
    child.on("error", () =>
      fail(new SiteError("Processor unavailable. Check Python and retry.")),
    );
    child.stdin.on("error", () => {});
    child.stdout.on("data", (b: Buffer) => {
      size += b.length;
      if (size > 116 * M) child.kill();
      else parts.push(b);
    });
    child.on("close", (code) =>
      code === 0
        ? ok(Buffer.concat(parts).toString())
        : fail(new SiteError("Processing stopped. Check limits and retry.")),
    );
    child.stdin.end(bytes);
  });
  const data = JSON.parse(output);
  if (data.error) throw new SiteError(data.error);
  const m = manifest.parse(data);
  const files: Entry["files"] = new Map();
  let size = 0;
  for (const f of m.files) {
    const body = Buffer.from(f.content, "base64");
    ensure(
      !files.has(f.path) &&
        body.length === f.size &&
        body.length <= limits[2] &&
        createHash("sha256").update(body).digest("hex") === f.sha256,
    );
    files.set(f.path, { mime: f.mime, body: new Uint8Array(body) });
    size += body.length;
  }
  ensure(size === m.size && size <= limits[1] && files.has("index.html"));
  return { title: m.title, warnings: m.warnings, size, files };
}
export async function uploadSite(
  key: string,
  gift: string,
  id: string,
  filename: string,
  notes: string,
  req: Request,
) {
  owned(key, gift);
  const r = report(key, gift),
    v = vault(key);
  if (v.entries.has(id)) {
    ready(key, gift, id);
    return r;
  }
  ensure(!state.processing, "Another archive is processing. Retry shortly.");
  ensure(r.versions.length < historySize, "Delete an unused version first.");
  const size = Number(req.headers.get("content-length"));
  ensure(
    req.body &&
      size > 0 &&
      size <= maxZip &&
      filename.toLowerCase().endsWith(".zip"),
    "Choose a ZIP within the size limit.",
  );
  ensure(r.used + r.pending + size <= quota, "Website quota reached.");
  ensure(
    [...state.vaults.values()]
      .flatMap((v) => [...v.entries.values()])
      .reduce((n, e) => n + e.info.size, 0) +
      limits[1] <=
      512 * M,
    "Local preview is full.",
  );
  state.processing = true;
  v.pending.set(id, size);
  try {
    const reader = req.body.getReader(),
      chunks: Buffer[] = [];
    let total = 0;
    const deadline = setTimeout(() => {
      void reader.cancel().catch(() => {});
    }, 30000);
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        total += value.length;
        ensure(total <= size);
        chunks.push(Buffer.from(value));
      }
    } finally {
      clearTimeout(deadline);
    }
    ensure(total === size);
    const {
      files,
      title,
      warnings,
      size: expanded,
    } = await parseZip(Buffer.concat(chunks), req.signal);
    ensure(
      !req.signal.aborted && expanded + r.used <= quota,
      "Upload cancelled or quota exceeded.",
    );
    owned(key, gift);
    const count = (prefix: string) =>
      [...files.values()].filter((f) => f.mime.startsWith(prefix)).length;
    const number = (v.sequence.get(gift) ?? 0) + 1;
    v.sequence.set(gift, number);
    v.entries.set(id, {
      files,
      host: randomBytes(16).toString("hex") + ".localhost",
      bound: false,
      expires: Date.now() + 3600000,
      info: {
        id,
        gift,
        filename,
        notes,
        title,
        warnings,
        number,
        size: expanded,
        compressed: size,
        count: files.size,
        created: new Date().toISOString(),
        images: count("image/"),
        styles: count("text/css"),
        scripts: count("text/javascript"),
        active: false,
      },
    });
  } finally {
    v.pending.delete(id);
    state.processing = false;
  }
  return report(key, gift);
}
function resolveGrant(host: string, t: string, session: boolean) {
  const r = state.grants.get(t);
  if (!r || r.session !== session || r.expires <= Date.now()) return;
  const e = state.vaults.get(r.key)?.entries.get(r.version);
  if (!e || e.host !== host || e.expires <= Date.now()) return;
  const c = current(r.key, e.info.gift);
  if (r.preview) {
    if ((c && (c.state === "locked" || c.author_id !== "1")) || (!c && e.bound))
      return;
  } else if (
    !e.info.active ||
    !c ||
    c.state !== "available" ||
    c.version !== r.version
  )
    return;
  return { r, e };
}
export const broker = {
  async exchange(host: string, t: string) {
    const valid = resolveGrant(host, t, false);
    if (!valid) return null;
    state.grants.delete(t);
    const s = token();
    state.grants.set(s, {
      ...valid.r,
      session: true,
      expires: Date.now() + 300000,
    });
    return s;
  },
  async read(host: string, s: string, path: string) {
    return resolveGrant(host, s, true)?.e.files.get(path) ?? null;
  },
};
async function listen() {
  ensure(preview());
  if (!state.listener)
    state.listener = new Promise<void>((ok, fail) => {
      const server = createServer(async (req, res) => {
        try {
          const host = req.headers.host;
          ensure(
            host &&
              /^[a-f0-9]{32}\.localhost:3195$/.test(host) &&
              req.url?.startsWith("/") &&
              ["POST", "GET"].includes(req.method ?? ""),
          );
          const parts: Buffer[] = [];
          if (req.method === "POST") {
            ensure(req.headers["content-length"] === "64");
            for await (const b of req) parts.push(b);
          }
          const reply = await handle(
            new Request("http://" + host + req.url, {
              method: req.method,
              body: parts.length ? Buffer.concat(parts) : undefined,
              headers: {
                origin: req.headers.origin ?? "",
                "content-length": String(parts.length ? 64 : 0),
              },
            }),
            "http://127.0.0.1:3188",
            broker,
          );
          res.writeHead(reply.status, Object.fromEntries(reply.headers));
          res.end(Buffer.from(await reply.arrayBuffer()));
        } catch {
          res.writeHead(403);
          res.end();
        }
      });
      server.on("error", () => {
        state.listener = undefined;
        fail(new SiteError("Isolated host unavailable. Check port 3195."));
      });
      server.listen(3195, "127.0.0.1", () => {
        server.unref();
        ok();
      });
    });
  await state.listener;
}
export async function launch(key: string, gift: string, version?: string) {
  cleanup();
  const c = current(key, gift);
  if (!version) ensure(c?.state === "available" && c.version);
  const e = version
    ? ready(key, gift, version)
    : vault(key).entries.get(c?.state === "available" ? c.version! : "");
  ensure(e && e.info.gift === gift && (version || e.info.active));
  await listen();
  const t = token();
  state.grants.set(t, {
    key,
    version: e.info.id,
    expires: Date.now() + 30000,
    preview: !!version,
    session: false,
  });
  return "http://" + e.host + ":3195/start#" + t;
}
