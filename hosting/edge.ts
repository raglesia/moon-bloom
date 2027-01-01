// Shared by the isolated loopback host and the edge adapter. No application imports.
export const permissions =
  "camera=(), microphone=(), geolocation=(), clipboard-read=(), clipboard-write=(), payment=(), fullscreen=(), usb=(), serial=(), bluetooth=(), display-capture=(), accelerometer=(), gyroscope=(), publickey-credentials-get=(), storage-access=(), web-share=(), autoplay=()";
type Asset = { mime: string; body: BodyInit };
export interface Broker {
  exchange(host: string, ticket: string): Promise<string | null>;
  read(host: string, session: string, path: string): Promise<Asset | null>;
}
const ticketPattern = /^[a-f0-9]{64}$/;
export async function handle(request: Request, parent: string, broker: Broker) {
  const url = new URL(request.url),
    host = url.hostname;
  const deny = () =>
    new Response("This experience has expired.", {
      status: 403,
      headers: {
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  try {
    const headers = new Headers({
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Permissions-Policy": permissions,
      "Access-Control-Allow-Origin": "null",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
      "X-DNS-Prefetch-Control": "off",
    });
    const base =
      "sandbox allow-scripts; default-src 'none'; object-src 'none'; frame-src 'none'; worker-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors " +
      parent +
      "; ";
    if (url.pathname === "/start" && request.method === "GET") {
      headers.set(
        "Content-Security-Policy",
        base +
          "script-src 'unsafe-inline'; connect-src " +
          url.origin +
          "/exchange",
      );
      return new Response(
        `<!doctype html><meta charset="utf-8"><body>Opening…<script>
 const ticket=location.hash.slice(1);
 fetch('/exchange',{method:'POST',body:ticket,credentials:'omit',referrerPolicy:'no-referrer'}).then(r=>r.text()).then(s=>{if(!/^[a-f0-9]{64}$/.test(s))throw Error();location.replace('/v/'+s+'/index.html')}).catch(()=>document.body.textContent='Expired. Restart the website.')</script>`,
        { headers },
      );
    }
    if (
      url.pathname === "/exchange" &&
      request.method === "POST" &&
      request.headers.get("origin") === "null" &&
      Number(request.headers.get("content-length")) === 64
    ) {
      const t = await request.text();
      if (!ticketPattern.test(t)) return deny();
      const session = await broker.exchange(host, t);
      return session ? new Response(session, { headers }) : deny();
    }
    const [, v, s, ...parts] = url.pathname.split("/");
    if (
      request.method !== "GET" ||
      v !== "v" ||
      !ticketPattern.test(s) ||
      /%2f|%5c/i.test(url.pathname)
    )
      return deny();
    const path = decodeURIComponent(parts.join("/"));
    if (
      !path ||
      path
        .split("/")
        .some((x) => !x || x === "." || x === ".." || /[\\%\x00]/.test(x))
    )
      return deny();
    const asset = await broker.read(host, s, path);
    if (!asset) return deny();
    const source = url.origin + "/v/" + s + "/";
    headers.set(
      "Content-Security-Policy",
      base +
        "script-src 'unsafe-inline' " +
        source +
        "; style-src 'unsafe-inline' " +
        source +
        "; img-src " +
        source +
        "; font-src " +
        source +
        "; media-src " +
        source +
        "; connect-src " +
        source +
        "; manifest-src 'none'",
    );
    headers.set("Content-Type", asset.mime);
    return new Response(asset.body, { headers });
  } catch {
    return deny();
  }
}
type Bindings = {
  APP_ORIGIN: string;
  SITE_DOMAIN: string;
  AUTHORITY: { fetch: (req: Request) => Promise<Response> };
  PUBLISHED: { fetch: (req: Request) => Promise<Response> };
};
const worker = {
  async fetch(req: Request, env: Bindings) {
    const u = new URL(req.url);
    if (
      u.protocol !== "https:" ||
      u.hostname.split(".").slice(1).join(".") !== env.SITE_DOMAIN ||
      !/^[a-f0-9]{32}$/.test(u.hostname.split(".")[0]) ||
      new URL(env.APP_ORIGIN).protocol !== "https:"
    )
      return new Response(null, { status: 403 });
    async function verify(data: object) {
      const r = await env.AUTHORITY.fetch(
        new Request("https://authority.internal/check", {
          method: "POST",
          body: JSON.stringify(data),
        }),
      );
      if (!r.ok) throw Error();
      return r.json();
    }
    return handle(req, env.APP_ORIGIN, {
      async exchange(host, ticket) {
        return (await verify({ host, ticket })).session;
      },
      async read(host, session, path) {
        const { key, mime } = await verify({ host, session, path });
        if (!/^approved\/[a-f0-9-]{36}\/[a-f0-9]{64}$/.test(key)) return null;
        const file = await env.PUBLISHED.fetch(
          new Request("https://reader.internal/" + key),
        );
        return file.ok && file.body ? { mime, body: file.body } : null;
      },
    });
  },
};

export default worker;
