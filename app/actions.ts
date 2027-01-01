"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { client, member } from "@/lib/server";
import { preview, profile, theme, note } from "@/lib/core";
export async function enterDemo() {
  if (!preview()) redirect("/login");
  (await cookies()).set("fiction", crypto.randomUUID(), {
    httpOnly: true,
    sameSite: "strict",
    path: "/",
  });
  redirect("/");
}
export async function logout() {
  const db = await client();
  if (db) await db.auth.signOut({ scope: "local" });
  const jar = await cookies();
  for (const c of jar.getAll())
    if (
      c.name === "fiction" ||
      (c.name.startsWith("sb-") && c.name.includes("-auth-token"))
    )
      jar.delete(c.name);
  redirect("/login");
}
export async function authenticate(_: string, form: FormData) {
  const db = await client(),
    action = form.get("mode"),
    password = String(form.get("password") ?? ""),
    email = String(form.get("email") ?? "").trim();
  if (!db) return "Sign-in is unavailable in this environment.";
  const failure =
    "Unable to sign in. Check your details or request a new link.";
  if (action === "reset") {
    const token = String(form.get("token") ?? "");
    if (!token || password.length < 12 || password.length > 128)
      return "Use a valid link and 12–128 characters.";
    const recovery = token.startsWith("pkce:")
      ? await db.auth.exchangeCodeForSession(token.slice(5))
      : await db.auth.verifyOtp({ token_hash: token, type: "recovery" });
    if (recovery.error || !recovery.data.session) return failure;
    await member();
    if ((await db.auth.updateUser({ password })).error)
      return "Password rejected. Request another reset link.";
    await db.auth.signOut();
    redirect("/login?changed=1");
  }
  if (!z.email().safeParse(email).success) return failure;
  if (action === "forgot") {
    if (!process.env.APP_URL) return "Recovery is unavailable.";
    await db.auth.resetPasswordForEmail(email, {
      redirectTo: new URL("/reset", process.env.APP_URL).href,
    });
    return "If your email is registered, check your inbox for a reset link.";
  }
  if (
    !password ||
    password.length > 128 ||
    (await db.auth.signInWithPassword({ email, password })).error
  )
    return failure;
  await member();
  redirect("/");
}
export async function save(kind: string, input: unknown) {
  const { db, id, home } = await member();
  const fail = "Could not save. Check your entry and try again.";
  if (kind === "profile" || kind === "theme") {
    const p = profile.safeParse(input),
      t = theme.safeParse(input);
    const result =
      kind === "profile" && p.success
        ? await db
            .from("profiles")
            .update(p.data)
            .eq("id", id)
            .select("id")
            .single()
        : kind === "theme" && t.success
          ? await db
              .from("user_preferences")
              .update({ theme: t.data })
              .eq("user_id", id)
              .select("user_id")
              .single()
          : null;
    return result?.data ? "" : fail;
  }
  const parsed = z
    .object({ id: z.uuid().optional(), content: note.optional() })
    .safeParse(input);
  if (!parsed.success) return fail;
  const { id: key, content } = parsed.data;
  const table = db.from("love_notes");
  if (kind === "create" && content) {
    const { data } = await db
      .from("profiles")
      .select("id")
      .neq("id", id)
      .single();
    if (!data) return fail;
    return (
      await table
        .insert({
          author_id: id,
          recipient_id: data.id,
          relationship_id: home,
          content,
        })
        .select("id")
        .single()
    ).data
      ? ""
      : fail;
  }
  const query =
    kind === "delete"
      ? table.delete()
      : kind === "edit" && content
        ? table.update({ content })
        : null;
  if (!key || !query) return fail;
  return (
    await query
      .eq("id", key)
      .eq("author_id", id)
      .eq("relationship_id", home)
      .select("id")
      .single()
  ).data
    ? ""
    : fail;
}
