"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Gift as Present,
  Heart,
  LockKeyhole,
  Plus,
  ArrowLeft,
} from "lucide-react";
import { gifts } from "@/app/gift-actions";
import {
  categories,
  stamp,
  type Parcel,
  type Command,
  type Shelf,
} from "@/lib/gifts";
import type { Home } from "@/lib/core";
import { GiftCover } from "../media-tools";
import { Art } from "./art";
import { Experience } from "./website";
import { Editor } from "./editor";
import { Detail } from "./detail";
import { Button } from "../ui/button";
const path = (g: Parcel) => "/gifts/" + g.id;
const tabs = ["All Gifts", "Received", "Sent", "Upcoming", "Drafts"];
function timer(g: Parcel, now: number) {
  const s = Math.max(0, Math.ceil((Date.parse(g.unlock_at) - now) / 1000));
  return (
    <time className="countdown" dateTime={g.unlock_at}>
      {s
        ? [
            Math.floor(s / 86400),
            Math.floor(s / 3600) % 24,
            Math.floor(s / 60) % 60,
            s % 60,
          ]
            .map((n, i) => String(n).padStart(2, "0") + "dhms"[i])
            .join(" ")
        : "Checking delivery…"}
    </time>
  );
}
function Summary({
  items,
  now,
  me,
}: {
  items: Parcel[];
  now: number;
  me: string;
}) {
  const fresh = items.filter(
    (g) => g.state === "available" && !g.opened && g.recipient_id === me,
  );
  const upcoming = items
    .filter((g) => g.state === "locked")
    .sort((a, b) => Date.parse(a.unlock_at) - Date.parse(b.unlock_at));
  const recent = items
    .filter((g) => g.state === "available" && g.opened)
    .sort(
      (a, b) =>
        Date.parse(b.state !== "locked" ? b.opened! : "") -
        Date.parse(a.state !== "locked" ? a.opened! : ""),
    );
  return (
    <>
      <header>
        <h2>Gift Collection</h2>
        <Link href="/gifts/new">Create Gift</Link>
      </header>
      {fresh.length > 0 && (
        <Link className="surprise" href={path(fresh[0])}>
          You have a little surprise waiting for you.
        </Link>
      )}
      {[fresh[0], upcoming[0], recent[0]].map((g, i) =>
        g ? (
          <Link key={g.id} href={path(g)} className="giftRow">
            {g.state === "locked" ? (
              <Art theme={g.theme} box />
            ) : (
              <GiftCover id={g.id}>
                <Art theme={g.cover} />
              </GiftCover>
            )}
            <span>
              <small>
                {["New arrival", "Wrapped surprise", "Recently opened"][i]}
              </small>
              {g.state === "locked" ? timer(g, now) : g.title}
            </span>
          </Link>
        ) : null,
      )}
      {!fresh.length && !upcoming.length && !recent.length && (
        <p>Your next surprise belongs here.</p>
      )}
      <Link href="/gifts">View All Gifts</Link>
    </>
  );
}
export function Studio({ home, page }: { home: Home; page: string }) {
  const [feed, set] = useState<Shelf>(),
    [now, tick] = useState(0),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const [tab, select] = useState(0),
    [query, search] = useState(""),
    [category, filter] = useState(""),
    [old, sort] = useState(false),
    [limit, more] = useState(6);
  const router = useRouter(),
    lock = useRef(false);
  const run = useCallback(
    async (cmd?: Command) => {
      if (lock.current) {
        if (cmd) warn("Refreshing gifts. Please retry.");
        return false;
      }
      lock.current = true;
      if (cmd) wait(true);
      warn("");
      try {
        const result = await gifts(cmd);
        if (!result.feed) {
          warn(result.error);
          return false;
        }
        set(result.feed);
        tick(Date.parse(result.feed.now));
        if (cmd && ["edit", "create", "delete"].includes(cmd.op))
          router.replace(cmd.op === "delete" ? "/gifts" : "/gifts/" + cmd.id);
        return true;
      } catch {
        warn("Could not reach Gift Studio. Please retry.");
        return false;
      } finally {
        lock.current = false;
        wait(false);
      }
    },
    [router],
  );
  const [, id, edit] = page.split("/"),
    creating = id === "new";
  useEffect(() => {
    if (!creating) queueMicrotask(() => void run());
  }, [run, creating]);
  useEffect(() => {
    if (!feed || edit || creating) return;
    const origin = performance.now(),
      start = Date.parse(feed.now);
    const deadline = Math.min(
      start + 30000,
      ...feed.items
        .filter((g) => g.state === "locked" || g.state === "scheduled")
        .map((g) => Date.parse(g.unlock_at)),
    );
    const interval = setInterval(() => {
      const time = start + performance.now() - origin;
      tick(time);
      if (time >= deadline && !lock.current) {
        clearInterval(interval);
        void run();
      }
    }, 1000);
    const refresh = () => {
      if (!document.hidden) void run();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [feed, run, edit, creating]);
  const alert = error && (
    <div role="alert">
      {error}{" "}
      {!creating && (!edit || !feed) && (
        <button onClick={() => void run()}>Retry</button>
      )}
    </div>
  );
  if (!feed && !creating)
    return (
      alert || (
        <div className="skeleton" role="status">
          Loading surprises…
        </div>
      )
    );
  const items = feed?.items ?? [],
    me = home.me.id;
  if (page === "home")
    return (
      <>
        {alert}
        <Summary items={items} me={me} now={now} />
      </>
    );
  const found = items.find((g) => g.id === id);
  const back = (
    <Link className="return" href="/gifts">
      <ArrowLeft /> All Gifts
    </Link>
  );
  if (
    creating ||
    (edit === "edit" &&
      found &&
      found.state !== "locked" &&
      found.author_id === me)
  )
    return (
      <div className="studio">
        {back}
        <Editor
          home={home}
          busy={busy}
          send={run}
          g={found?.state === "locked" ? undefined : found}
        />
        {alert}
      </div>
    );
  if (
    edit === "experience" &&
    found &&
    found.state !== "locked" &&
    found.version
  )
    return (
      <Experience
        gift={found.id}
        version={found.author_id === me ? found.version : undefined}
      />
    );
  if (id)
    return (
      <div className="studio">
        {back}
        {alert}
        {!found || edit ? (
          <p>This gift is unavailable.</p>
        ) : found.state === "locked" ? (
          <section className="keepsake">
            <Art theme={found.theme} box />
            <h1>A wrapped surprise</h1>
            {timer(found, now)}
            <p>
              {stamp(found.unlock_at, home.zone)} · {home.zone}
            </p>
          </section>
        ) : (
          <>
            {found.state === "scheduled" && (
              <p>
                {found.hidden ? "Completely hidden" : "Wrapped surprise"} ·{" "}
                {timer(found, now)}
              </p>
            )}
            {found.state === "draft" && <strong>Private draft</strong>}
            <Detail g={found} home={home} send={run} busy={busy} />
          </>
        )}
      </div>
    );
  const list = items
    .filter((g) => {
      if (g.state === "locked")
        return [0, 1, 3].includes(tab) && !query.trim() && !category;
      const mine = g.author_id === me;
      return (
        [
          true,
          !mine,
          mine && g.state !== "draft",
          g.state === "scheduled",
          g.state === "draft",
        ][tab] &&
        (!category || g.category === category) &&
        g.title.toLowerCase().includes(query.trim().toLowerCase())
      );
    })
    .sort((a, b) => {
      const key = (g: Parcel) =>
        Date.parse(g.state === "locked" ? g.unlock_at : g.created_at);
      return (key(a) - key(b)) * (old ? 1 : -1);
    });
  return (
    <div className="studio">
      <header>
        <div>
          <h1>Made with love</h1>
          <p>
            Little surprises, thoughtful moments, and everything we&apos;ve made
            for each other.
          </p>
        </div>
        <Button asChild>
          <Link href="/gifts/new">
            <Plus />
            Create Gift
          </Link>
        </Button>
      </header>
      <div className="giftTabs">
        {tabs.map((x, i) => (
          <button
            key={x}
            aria-pressed={tab === i}
            onClick={() => {
              select(i);
              more(6);
            }}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="filters">
        <input
          type="search"
          aria-label="Search by gift title"
          placeholder="Search by gift title"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Filter category"
          value={category}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Sort gifts"
          value={old ? "Oldest" : "Newest"}
          onChange={(e) => sort(e.target.value === "Oldest")}
        >
          <option>Newest</option>
          <option>Oldest</option>
        </select>
      </div>
      {alert}
      {!list.length && (
        <section role="status">
          <Present />
          <h2>No gifts here yet</h2>
          <p>Try another filter or create a surprise.</p>
          <button
            onClick={() => {
              filter("");
              search("");
              select(0);
            }}
          >
            Show all gifts
          </button>
        </section>
      )}
      <div className="collection">
        {list.slice(0, limit).map((g) => (
          <section className="giftCard" key={g.id}>
            {g.state === "locked" ? (
              <Art theme={g.theme} box />
            ) : (
              <GiftCover id={g.id}>
                <Art theme={g.cover} />
              </GiftCover>
            )}
            {g.state === "locked" ? (
              <>
                <small>
                  <LockKeyhole /> Upcoming
                </small>
                <h2>Wrapped surprise</h2>
                {timer(g, now)}
                <small>{stamp(g.unlock_at, home.zone)}</small>
                <Link href={path(g)}>View countdown</Link>
              </>
            ) : (
              <>
                <small>
                  {g.category} ·{" "}
                  {g.state === "available"
                    ? g.author_id === me
                      ? "Sent"
                      : g.opened
                        ? "Opened"
                        : "New"
                    : g.state === "draft"
                      ? "Private draft"
                      : "Scheduled"}
                </small>
                <h2>{g.title}</h2>
                <small>
                  From{" "}
                  {g.author_id === me
                    ? home.me.display_name
                    : home.partner.display_name}{" "}
                  · {g.occasion || stamp(g.unlock_at, home.zone)}
                </small>
                <p>{g.description}</p>
                <footer>
                  <Link href={path(g)}>
                    {g.state !== "available"
                      ? "Manage gift"
                      : g.opened
                        ? "Revisit Gift"
                        : "Open Gift"}
                  </Link>
                  <span aria-label="Reactions">
                    <Heart />
                    {Object.keys(g.reactions).length}
                  </span>
                </footer>
              </>
            )}
          </section>
        ))}
      </div>
      {limit < list.length && (
        <Button onClick={() => more(limit + 6)}>Load more gifts</Button>
      )}
    </div>
  );
}
