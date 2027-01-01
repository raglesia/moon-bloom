"use client";
import { useState, useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import {
  Sun,
  Moon,
  CloudSun,
  Heart,
  PenLine,
  Trash2,
  X,
  Gift,
  ImagePlus,
  Camera,
  Mail,
  Feather,
  ArrowRight,
  CalendarHeart,
  Cake,
  NotebookPen,
} from "lucide-react";
import { save } from "@/app/actions";
import {
  type Home,
  type Note,
  localDate,
  duration,
  profile,
  owns,
  note,
} from "@/lib/core";
import { WebsiteUsage } from "./gifts/website";
import { Timeline, Notifications } from "./timeline";
import { Watch } from "./social";
import type { Limits } from "@/lib/timeline";
import { Memories, Recent } from "./memories";
import { FacesProvider, Face, Picture, Storage } from "./media-tools";
import { Studio } from "./gifts/studio";
import { Navigation, title } from "./navigation";
import { Button } from "./ui/button";
const date = (iso: string, weekday = false) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: "UTC",
    weekday: weekday ? "long" : undefined,
    month: "long",
    day: "numeric",
    year: "numeric",
  });
const amount = (n: number, label: string) =>
  n + " " + label + (n === 1 ? "" : "s");
const actions = [
  ["Share a Moment", "timeline/new", Camera],
  ["Upload Memories", "memories/upload", ImagePlus],
  ["Write a Letter", "letters", Mail],
  ["Create a Gift", "gifts/new", Gift],
  ["Leave a Note", "notes", Feather],
] as const;
export default function Dashboard({
  limits,
  initial,
  page,
  time,
}: {
  limits: Limits;
  initial: Home;
  page: string;
  time: ReturnType<typeof localDate>;
}) {
  const [ready, setReady] = useState(!initial.demo);
  const [fiction, setFiction] = useState(initial),
    [clock, tick] = useState(time);
  const home = initial.demo ? fiction : initial;
  const { demo, me, partner, zone, start, notes } = home;
  const router = useRouter(),
    reduce = useReducedMotion();
  const dialog = useRef<HTMLDialogElement>(null);
  const [editing, edit] = useState<Note>(),
    [remove, deleting] = useState(false),
    [sent, tab] = useState(false);
  const [status, set] = useState(""),
    [pending, run] = useTransition();
  useEffect(() => {
    if (initial.demo) {
      const stored = sessionStorage.getItem("fiction");
      queueMicrotask(() => {
        if (stored) setFiction(JSON.parse(stored));
        setReady(true);
      });
    }
    const timer = setInterval(() => tick(localDate(new Date(), zone)), 30000);
    return () => clearInterval(timer);
  }, [initial.demo, zone]);
  function openComposer(n?: Note, del = false) {
    setOpening((previous) => previous + 1);
    set("");
    edit(n);
    deleting(del);
  }
  const [opening, setOpening] = useState(0);
  useEffect(() => {
    if (opening) dialog.current?.showModal();
  }, [opening]);
  if (!ready)
    return (
      <main className="p-8" aria-busy="true">
        Opening your preview…
      </main>
    );
  function commit(kind: string, value: object | string, updated: Home) {
    set("");
    run(async () => {
      try {
        if (demo) {
          sessionStorage.setItem("fiction", JSON.stringify(updated));
          setFiction(updated);
        } else {
          const error = await save(kind, value);
          if (error) {
            set(error);
            return;
          }
          router.refresh();
        }
        dialog.current?.close();
        set(
          kind === "delete"
            ? "Note deleted."
            : kind === "create"
              ? "Note sent."
              : "Saved.",
        );
        if (["create", "edit", "delete"].includes(kind)) tab(true);
      } catch {
        set("Could not save. Please try again.");
      }
    });
  }
  function submit(form: FormData) {
    const content = note.safeParse(form.get("content"));
    if (editing && !owns(editing, me.id)) return;
    if (remove && editing)
      return commit(
        "delete",
        { id: editing.id },
        { ...home, notes: notes.filter((n) => n.id !== editing.id) },
      );
    if (!content.success) return set("Write 1–500 characters.");
    const n = {
      id: editing?.id ?? crypto.randomUUID(),
      author_id: me.id,
      recipient_id: partner.id,
      content: content.data,
      created_at: editing?.created_at ?? new Date().toISOString(),
    };
    commit(
      editing ? "edit" : "create",
      { id: editing?.id, content: n.content },
      {
        ...home,
        notes: editing
          ? notes.map((x) => (x.id === n.id ? n : x))
          : [n, ...notes],
      },
    );
  }
  const { day, hour } = clock,
    period = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening",
    Sky = hour < 6 || hour >= 18 ? Moon : hour < 12 ? Sun : CloudSun;
  const d = duration(start, day),
    received = notes.filter((n) => n.recipient_id === me.id);
  const events = [
    ["Monthsary", d.monthly, CalendarHeart],
    ["Anniversary", d.annual, Cake],
  ] as const;
  const left = (n: number) => (n ? amount(n, "day") : "Today");
  const renderNote = (n: Note) => (
    <article key={n.id}>
      <Face mine={owns(n, me.id)} />
      <p>{n.content}</p>
      <footer>
        <span>
          {owns(n, me.id) ? "To " : "From "}
          {partner.display_name} ·{" "}
          {date(localDate(new Date(n.created_at), zone).day)}
        </span>
        {owns(n, me.id) && (
          <>
            <button
              disabled={pending}
              aria-label="Edit note"
              onClick={() => openComposer(n)}
            >
              <PenLine />
            </button>
            <button
              disabled={pending}
              aria-label="Delete note"
              onClick={() => openComposer(n, true)}
            >
              <Trash2 />
            </button>
          </>
        )}
      </footer>
    </article>
  );
  const empty = (
    <p className="muted">No notes here yet. Send a little hello.</p>
  );
  return (
    <Watch limits={limits}>
      <FacesProvider>
        <div className="shell" data-theme={home.theme}>
          <Navigation page={page} create={() => openComposer()} demo={demo} />
          <motion.main
            initial={{ opacity: 0.93 }}
            transition={{ duration: reduce ? 0 : 0.24 }}
            animate={{ opacity: 1 }}
          >
            {page.startsWith("timeline") || page === "profile/partner" ? (
              <Timeline home={home} page={page} />
            ) : page === "notifications" ? (
              <Notifications home={home} />
            ) : page.startsWith("memories") ? (
              <Memories page={page} home={home} />
            ) : page.startsWith("gifts") ? (
              <Studio page={page} home={home} />
            ) : page === "home" ? (
              <>
                <header>
                  <div>
                    <h1>
                      Good {period}, {me.nickname || me.display_name}.{" "}
                      <Sky className="sky" />
                    </h1>
                    <p>{date(day, true)}</p>
                  </div>
                  <Link
                    href="/profile"
                    aria-label="My profile"
                    className="avatar"
                  >
                    <Face initial={me.display_name[0]} />
                  </Link>
                </header>
                <section className="hero">
                  <div className="couple">
                    <span className="avatar">
                      <Face initial={me.display_name[0]} />
                    </span>
                    <span className="avatar">
                      <Face mine={false} initial={partner.display_name[0]} />
                    </span>
                    {me.display_name} &amp; {partner.display_name}
                  </div>
                  <h2>{amount(d.total, "day")} together</h2>
                  <p>
                    {amount(d.years, "year")}, {amount(d.months, "month")},{" "}
                    {amount(d.days, "day")}
                  </p>
                  <p className="since">
                    <Heart size={16} fill="currentColor" />{" "}
                    {day < start ? "Starting" : "Since"} {date(start)}
                  </p>
                  <div className="count">
                    {events.map(([label, event]) => (
                      <div key={label}>
                        {label}
                        <strong>{left(event.left)}</strong>
                      </div>
                    ))}
                  </div>
                </section>
                <section className="quick" aria-label="Quick actions">
                  {actions.map(([label, key, Icon]) =>
                    key === "notes" ? (
                      <button key={key} onClick={() => openComposer()}>
                        <Icon />
                        {label}
                      </button>
                    ) : (
                      <Link key={key} href={"/" + key}>
                        <Icon />
                        <span>
                          {label}
                          {key !== "timeline/new" &&
                            key !== "memories/upload" &&
                            key !== "gifts/new" && <small>Coming soon</small>}
                        </span>
                      </Link>
                    ),
                  )}
                </section>
                <div className="panels">
                  <section className="paper">
                    <header>
                      <h2>
                        <Mail />
                        Little Love Notes
                      </h2>
                      <Link href="/notes">
                        View all <ArrowRight />
                      </Link>
                    </header>
                    {received.length ? renderNote(received[0]) : empty}
                    <button onClick={() => openComposer()}>
                      <Feather />
                      Leave a Note
                    </button>
                  </section>
                  <section>
                    <h2>Upcoming Special Days</h2>
                    {events.map(([label, event, Icon]) => (
                      <div className="event" key={label}>
                        <Icon />
                        <div>
                          <b>{label}</b>
                          <small>{date(event.date)}</small>
                        </div>
                        <strong>{left(event.left)}</strong>
                      </div>
                    ))}
                  </section>
                  <section>
                    <h2>Recent Memories</h2>
                    <Recent />
                  </section>
                  <section className="gifts">
                    <Studio page="home" home={home} />
                  </section>
                </div>
                <Timeline home={home} page="home" />
              </>
            ) : (
              <>
                {page === "profile" ? (
                  <Timeline page={page} home={home} />
                ) : (
                  <h1>{title(page)}</h1>
                )}
                {page === "notes" ? (
                  <section>
                    <Button onClick={() => openComposer()}>
                      <NotebookPen />
                      Leave a Note
                    </Button>
                    <div className="tabs">
                      {["Received", "Sent"].map((x, i) => (
                        <button
                          key={x}
                          aria-pressed={sent === !!i}
                          onClick={() => tab(!!i)}
                        >
                          {x}
                        </button>
                      ))}
                    </div>
                    {(sent
                      ? notes.filter((n) => owns(n, me.id))
                      : received
                    ).map((n) => renderNote(n))}
                    {!(sent
                      ? notes.some((n) => owns(n, me.id))
                      : received.length) && empty}
                  </section>
                ) : page === "profile" ? (
                  <form
                    id="profile-edit"
                    className="panel fields accountForm"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const result = profile.safeParse(
                        Object.fromEntries(new FormData(e.currentTarget)),
                      );
                      if (!result.success)
                        return set(
                          "Enter a display name and check the field lengths.",
                        );
                      commit("profile", result.data, {
                        ...home,
                        me: { ...me, ...result.data },
                      });
                    }}
                  >
                    <span className="avatar">
                      <Face initial={me.display_name[0]} />
                    </span>
                    <Picture />
                    <label>
                      Display name
                      <input
                        name="display_name"
                        required
                        maxLength={50}
                        defaultValue={me.display_name}
                      />
                    </label>
                    <label>
                      Nickname
                      <input
                        name="nickname"
                        maxLength={40}
                        defaultValue={me.nickname}
                      />
                    </label>
                    <label>
                      Bio
                      <textarea
                        name="bio"
                        maxLength={300}
                        defaultValue={me.bio}
                      />
                    </label>
                    <Button disabled={pending}>Save profile</Button>
                  </form>
                ) : page === "settings" ? (
                  <section>
                    <h2>Appearance</h2>
                    <div className="tabs">
                      {(["light", "dark", "system"] as const).map((t) => (
                        <button
                          disabled={pending}
                          key={t}
                          aria-pressed={home.theme === t}
                          onClick={() =>
                            commit("theme", t, { ...home, theme: t })
                          }
                        >
                          {title(t)}
                        </button>
                      ))}
                    </div>
                    <Storage />
                    {demo && <WebsiteUsage />}
                  </section>
                ) : (
                  <section className="soon">
                    <BrandFlower />
                    <h2>Coming soon</h2>
                    <p>
                      We’re saving this page for {title(page).toLowerCase()}.
                    </p>
                    <Link href="/">Back home</Link>
                  </section>
                )}
              </>
            )}
            <p role="status">{pending ? "Saving…" : status}</p>
            {demo && <small>Fictional preview · Temporary data</small>}
          </motion.main>
          <dialog
            ref={dialog}
            aria-labelledby="compose"
            onCancel={(e) => {
              if (pending) e.preventDefault();
            }}
          >
            <form
              key={opening}
              className="fields"
              onSubmit={(e) => {
                e.preventDefault();
                submit(new FormData(e.currentTarget));
              }}
            >
              <header>
                <h2 id="compose">
                  {remove
                    ? "Delete this note?"
                    : editing
                      ? "Edit note"
                      : "A note for " + partner.display_name}
                </h2>
                <button
                  type="button"
                  disabled={pending}
                  aria-label="Close"
                  onClick={() => dialog.current?.close()}
                >
                  <X />
                </button>
              </header>
              {remove ? (
                <p>This permanently removes the note for both of you.</p>
              ) : (
                <textarea
                  name="content"
                  aria-label="Note"
                  placeholder="Something I wanted to tell you…"
                  required
                  maxLength={500}
                  defaultValue={editing?.content}
                />
              )}
              <p role="status">{status}</p>
              <Button
                variant={remove ? "destructive" : "default"}
                disabled={pending}
              >
                {pending
                  ? "Saving…"
                  : remove
                    ? "Delete note"
                    : editing
                      ? "Save changes"
                      : "Send note"}
              </Button>
            </form>
          </dialog>
        </div>
      </FacesProvider>
    </Watch>
  );
}
function BrandFlower() {
  return (
    <div className="brand">
      <span />
    </div>
  );
}
