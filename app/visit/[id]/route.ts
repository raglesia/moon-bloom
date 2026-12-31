import { destination } from "@/lib/gift-server";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const url = await destination((await params).id);
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
  };
  return url
    ? new Response(null, {
        status: 303,
        headers: { ...headers, Location: url },
      })
    : new Response("This gift or website is unavailable.", {
        status: 404,
        headers,
      });
}
