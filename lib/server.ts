import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { preview, type Home, type Note } from "./core";
export async function client() {
  const jar = await cookies(),
    url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (preview() || !url || !key) return null;
  return createServerClient(url, key, {
    cookieOptions: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(list) {
        try {
          list.forEach((c) => jar.set(c.name, c.value, c.options));
        } catch {
          /* Proxy refreshes cookies during Server Component reads. */
        }
      },
    },
  });
}
export async function member() {
  const db = await client();
  if (!db) redirect("/login");
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await db
    .from("relationship_members")
    .select("relationship_id")
    .eq("user_id", user.id)
    .single();
  if (!data) redirect("/login?denied=1");
  return { db, id: user.id, home: data.relationship_id as string };
}
export async function loadHome(): Promise<Home> {
  if (preview()) {
    if (!/^[a-f0-9-]{36}$/.test((await cookies()).get("fiction")?.value ?? ""))
      redirect("/login");
    return {
      demo: true,
      me: { id: "1", display_name: "Mia", nickname: "Mia", bio: "" },
      partner: { id: "2", display_name: "Noah", nickname: "Noah", bio: "" },
      theme: "system",
      zone: "Asia/Manila",
      start: "2026-11-18",
      notes: [
        {
          id: "sample",
          author_id: "2",
          recipient_id: "1",
          created_at: new Date().toISOString(),
          content:
            "I saw the ocean turn pink tonight and wished you were here to see it with me.",
        },
      ],
    };
  }
  const { db, id, home } = await member();
  const [r, p, t] = await Promise.all([
    db
      .from("relationships")
      .select("relationship_start_date,timezone")
      .eq("id", home)
      .single(),
    db.from("profiles").select("id,display_name,nickname,bio"),
    db.from("user_preferences").select("theme").eq("user_id", id).single(),
  ]);
  const me = p.data?.find((x) => x.id === id),
    partner = p.data?.find((x) => x.id !== id);
  if (!me || !partner || !r.data || !t.data) throw Error("Incomplete home");
  const notes: Note[] = [];
  for (;;) {
    const { data, error } = await db
      .from("love_notes")
      .select("id,content,author_id,recipient_id,created_at")
      .eq("relationship_id", home)
      .order("created_at", { ascending: false })
      .order("id")
      .range(notes.length, notes.length + 99);
    if (error) throw Error("Notes unavailable");
    notes.push(...data);
    if (data.length < 100) break;
  }
  return {
    demo: false,
    me,
    partner,
    notes,
    theme: t.data.theme,
    start: r.data.relationship_start_date,
    zone: r.data.timezone,
  };
}
