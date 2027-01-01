"use server";
import { access, shelf } from "@/lib/gift-server";
import { command, reactions, type Shelf } from "@/lib/gifts";
import { approved } from "@/lib/destination";
export async function checkWebsite(raw: string) {
  const ctx = await access();
  return typeof raw === "string" ? approved(raw.trim(), ctx.hosts) : null;
}
export async function gifts(
  input?: unknown,
): Promise<{ error: string; feed?: Shelf }> {
  const ctx = await access();
  const fail = (error: string) => ({ error });
  try {
    if (input === undefined) return { error: "", feed: await shelf(ctx) };
    const cmd = command.parse(input),
      { op, data, value, comment } = cmd;
    if (op === "create" || op === "edit") {
      if (
        !data ||
        (!data.draft && (!data.message || (!data.url && !data.version)))
      )
        return fail("Add your title, message and approved website.");
      if (data.version && (!ctx.key || data.url))
        return fail("Choose one available website.");
      if (data.url) {
        const safe = approved(data.url, ctx.hosts);
        if (!safe) return fail("Choose an approved HTTPS website.");
        data.url = safe;
      }
      if (data.unlock_at && Date.parse(data.unlock_at) <= Date.now())
        return fail("Choose a future delivery time.");
    } else {
      if (data) throw Error();
      if (op === "react" && value !== "" && !reactions.some((r) => r === value))
        throw Error();
      if ((op === "revise" || op === "comment") && !value)
        return fail("Write 1–500 characters.");
      if ((op === "revise" || op === "erase") && !comment) throw Error();
    }
    return { error: "", feed: await shelf(ctx, cmd) };
  } catch {
    return fail(
      "Gift unavailable. Check your entries and approved host, then retry.",
    );
  }
}
