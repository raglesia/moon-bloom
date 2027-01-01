import { command } from "@/lib/timeline";
import { timeline } from "@/lib/timeline-server";
import { context } from "@/lib/media-db";
import { Problem } from "@/lib/media";
const headers = { "Cache-Control": "private, no-store" };
export async function POST(req: Request) {
  try {
    const origin = req.headers.get("origin");
    if (
      !origin ||
      new URL(origin).host !== req.headers.get("host") ||
      (process.env.NODE_ENV === "production" &&
        !origin.startsWith("https://")) ||
      req.headers.get("content-type") !== "application/json" ||
      Number(req.headers.get("content-length")) > 40000
    )
      return new Response(null, { status: 403, headers });
    const input = command.safeParse(await req.json());
    if (!input.success) throw new Problem("Check the dates and field lengths.");
    const c = await context().catch(() => null);
    if (!c)
      return Response.json(
        {
          error:
            "Session unavailable. Sign in again or check storage settings.",
        },
        { headers, status: 401 },
      );
    return Response.json(await timeline(c, input.data), { headers });
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof Problem
            ? e.message
            : "Could not complete this action. Please retry.",
      },
      { headers, status: 400 },
    );
  }
}
