import { Readable } from "node:stream";
import { z } from "zod";
import { context, scoped } from "@/lib/media-db";
import { check, Problem, request } from "@/lib/media";
import { storage, key } from "@/lib/media-storage";
import { gift, library } from "@/lib/media-library";
import { cleanup, upload } from "@/lib/media-upload";
import { preview } from "@/lib/core";
export const maxDuration = 300;
const headers = {
  "Cache-Control": "private, no-store",
  "Cross-Origin-Resource-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
};
async function safe(work: () => Promise<unknown>) {
  try {
    const body = await work();
    return body instanceof Response ? body : Response.json(body, { headers });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof Problem
            ? e.message
            : e instanceof z.ZodError
              ? "Check format, dates and field lengths."
              : "Media unavailable. Please try again.",
      },
      { status: 400, headers },
    );
  }
}
function origin(req: Request) {
  const from = req.headers.get("origin");
  check(
    from &&
      new URL(from).host === req.headers.get("host") &&
      (process.env.NODE_ENV !== "production" || from.startsWith("https://")),
  );
}
export function POST(req: Request) {
  return safe(async () => {
    if (new URL(req.url).searchParams.has("cleanup")) {
      const secret = process.env.MEDIA_CLEANUP_SECRET;
      check(
        !preview() &&
          secret &&
          secret.length >= 32 &&
          req.headers.get("authorization") === "Bearer " + secret,
      );
      return cleanup();
    }
    origin(req);
    check(
      Number(req.headers.get("content-length")) <= 16384 &&
        req.headers.get("content-type") === "application/json",
    );
    const x = request.parse(await req.json()),
      c = await context();
    return ["init", "finish", "cancel", "purge"].includes(x.op)
      ? upload(c, x)
      : library(c, x);
  });
}
export function PUT(req: Request) {
  return safe(async () => {
    check(preview());
    origin(req);
    const id = z.uuid().parse(new URL(req.url).searchParams.get("id")),
      c = await context();
    return scoped(c, async (q) => {
      const [u] =
        await q`select size from media_uploads where id=${id} and home=${c.home} and owner_id=${c.me} and status='pending' and expires>now()`;
      check(u && u.size === Number(req.headers.get("content-length")));
      await storage().put(
        key(id, "", "pending", false),
        Buffer.from(await req.arrayBuffer()),
        "application/octet-stream",
      );
      return {};
    });
  });
}
export function GET(req: Request) {
  return safe(async () => {
    const params = new URL(req.url).searchParams,
      id = z.uuid().parse(params.get("id")),
      kind = z
        .enum(["original", "thumb", "display"])
        .parse(params.get("kind") || "thumb"),
      g = params.get("gift"),
      c = await context();
    if (g) await gift(c, z.uuid().parse(g));
    const v = await scoped(c, async (q) => {
      const [row] =
        await q`select purpose,duration,mime,bytes::int from media_assets a join media_variants v on v.asset=a.id where home=${c.home} and a.id=${id} and deleted_at is null and kind=${kind} and (purpose='memory' or (purpose='avatar' and kind='thumb') or (purpose='cover' and kind<>'original' and exists(select from gift_covers where asset=a.id and id=${g}::uuid)))`;
      check(row);
      return row;
    });
    const range = req.headers.get("range"),
      match = range?.match(/^bytes=(\d*)-(\d*)$/);
    let start = 0,
      end = v.bytes - 1;
    if (range) {
      if (!match || (!match[1] && !match[2]))
        return new Response(null, { status: 416, headers });
      start = match[1] ? +match[1] : Math.max(0, v.bytes - Number(match[2]));
      if (match[1] && match[2]) end = Math.min(end, +match[2]);
      if (start > end)
        return new Response(null, {
          status: 416,
          headers: { ...headers, "Content-Range": "bytes */" + v.bytes },
        });
    }
    const stream = await storage().read(
      key(id, v.purpose, kind, !!v.duration),
      range ? [start, end] : undefined,
    );
    const extension =
      v.mime === "video/quicktime" ? "mov" : v.mime.split("/")[1];
    return new Response(Readable.toWeb(stream) as ReadableStream, {
      status: range ? 206 : 200,
      headers: {
        ...headers,
        "Content-Type": v.mime,
        "Content-Length": String(end - start + 1),
        "Accept-Ranges": "bytes",
        ...(range
          ? { "Content-Range": "bytes " + start + "-" + end + "/" + v.bytes }
          : {}),
        ...(kind === "original" || params.has("download")
          ? {
              "Content-Disposition":
                'attachment; filename="memory-' + id + "." + extension + '"',
            }
          : {}),
      },
    });
  });
}
