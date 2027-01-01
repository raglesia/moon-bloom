import type postgres from "postgres";
import { createHash, randomBytes } from "node:crypto";
// Internal service binding only. Use a dedicated role with EXECUTE on two routines.
export function authority(db: postgres.Sql) {
  const hash = (v: string) => createHash("sha256").update(v).digest();
  const deny = () => new Response(null, { status: 403 });
  return async (request: Request) => {
    try {
      if (
        request.method !== "POST" ||
        request.url !== "https://authority.internal/check"
      )
        return deny();
      const { host, ticket, session, path } = await request.json();
      if (typeof host !== "string" || host.length > 253) return deny();
      const opaque = (t: unknown) =>
        typeof t === "string" && /^[a-f0-9]{64}$/.test(t);
      const headers = { "Cache-Control": "private, no-store" };
      if (opaque(ticket)) {
        const fresh = randomBytes(32).toString("hex");
        const [result] =
          await db`select bloom.website_exchange(${host},${hash(ticket)},${hash(fresh)}) ok`;
        return result?.ok
          ? Response.json({ session: fresh }, { headers })
          : deny();
      }
      if (!opaque(session) || typeof path !== "string" || path.length > 1024)
        return deny();
      const [asset] =
        await db`select * from bloom.website_asset(${host},${hash(session)},${path})`;
      return asset ? Response.json(asset, { headers }) : deny();
    } catch {
      return deny();
    }
  };
}
