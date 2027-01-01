import { z } from "zod";
import { preview } from "@/lib/core";
import { access } from "@/lib/gift-server";
import {
  ensure,
  launch,
  owned,
  remove,
  report,
  SiteError,
  uploadSite,
} from "@/lib/website-server";
export const runtime = "nodejs";
const headers = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
};
export async function POST(req: Request) {
  if (!preview() || process.env.GIFT_SITE_HOSTING !== "local")
    return new Response(null, { status: 404, headers });
  try {
    ensure(
      req.headers.get("host") === "127.0.0.1:3188" &&
        req.headers.get("origin") === "http://127.0.0.1:3188",
    );
    const { key } = await access();
    ensure(key);
    const type = req.headers.get("content-type");
    if (type === "application/zip") {
      const field = (k: string) =>
        decodeURIComponent(req.headers.get("x-" + k) ?? "");
      const result = await uploadSite(
        key,
        z.uuid().parse(field("gift")),
        z.uuid().parse(field("version")),
        z.string().max(160).parse(field("filename")),
        z.string().max(160).parse(field("notes")),
        req,
      );
      return Response.json(result, { headers });
    }
    ensure(
      type === "application/json" &&
        Number(req.headers.get("content-length")) < 1024,
    );
    const { op, gift, version } = z
      .object({
        op: z.enum(["usage", "versions", "remove", "launch"]),
        gift: z.uuid().optional(),
        version: z.uuid().optional(),
      })
      .parse(await req.json());
    if (op === "usage") return Response.json(report(key), { headers });
    ensure(gift);
    if (op === "launch")
      return Response.json(
        { url: await launch(key, gift, version) },
        { headers },
      );
    owned(key, gift);
    if (op === "remove") {
      ensure(version);
      remove(key, gift, version);
    }
    return Response.json(report(key, gift), { headers });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof SiteError
            ? e.message
            : "Unavailable. Check your archive and try again.",
      },
      { headers, status: 400 },
    );
  }
}
