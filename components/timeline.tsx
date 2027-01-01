"use client";
/* eslint-disable @next/next/no-img-element */
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bookmark,
  Ellipsis,
  MapPin,
  MessageCircle,
  Pin,
  Play,
  SlidersHorizontal,
  Bell,
  Feather,
} from "lucide-react";
import {
  Avatar,
  Updates,
  Time,
  ReactTo,
  Thread,
  social,
  refresh,
  Badge,
} from "./social";
import { Editor, Tools, GiftTile } from "./post-editor";
import { api, src } from "./media-tools";
import { Viewer } from "./memories";
import type { Home } from "@/lib/core";
import type { Library, Memory } from "@/lib/media";
import {
  moods,
  faces,
  type Post,
  type Page,
  type Notice,
  type Thumb,
} from "@/lib/timeline";
function Collage({ items, home }: { items: Thumb[]; home: Home }) {
  const [photo, show] = useState<Memory>(),
    [error, say] = useState(""),
    [busy, wait] = useState(false),
    seq = useRef(0);
  async function view(i: number) {
    const ticket = ++seq.current;
    try {
      const { items: photos } = await api<Library>("list", { id: items[i].id });
      if (ticket !== seq.current) return;
      if (!photos.length) throw Error();
      show(photos[0]);
      say("");
    } catch {
      say("This memory is unavailable.");
      show(undefined);
    }
  }
  const index = items.findIndex((f) => f.id === photo?.id);
  return (
    <>
      <div className={"collage group" + Math.min(4, items.length)}>
        {items.slice(0, 4).map((f, i) => (
          <button key={f.id} onClick={() => view(i)}>
            <img
              loading="lazy"
              alt={f.alt || "Open memory"}
              src={src(
                f.id,
                items.length === 1 && !f.duration ? "display" : "thumb",
              )}
            />
            {!!f.duration && (
              <small>
                <Play />
                {Math.floor(f.duration / 60)}:
                {String(Math.floor(f.duration % 60)).padStart(2, "0")}
              </small>
            )}
            {i === 3 && items.length > 4 && (
              <strong>+{items.length - 4}</strong>
            )}
          </button>
        ))}
      </div>
      {photo && (
        <div className="library">
          <Viewer
            f={photo}
            home={home}
            busy={busy}
            error={error}
            close={() => {
              seq.current++;
              show(undefined);
            }}
            step={(n) => view((index + n + items.length) % items.length)}
            act={async (op, fields) => {
              wait(true);
              try {
                await api(op, fields);
                await view(index);
              } catch {
                say("Unable to update memory.");
              } finally {
                wait(false);
              }
            }}
          />
        </div>
      )}
      {!photo && error && <small>{error}</small>}
    </>
  );
}
function Card({
  p,
  home,
  edit,
  reload,
  saved,
}: {
  p: Post;
  home: Home;
  edit: () => void;
  reload: () => void;
  saved: boolean;
}) {
  const name = (p.mine ? home.me : home.partner).display_name;
  const [more, expand] = useState(false),
    [comments, open] = useState(false),
    [count, update] = useState(p.count),
    [marked, save] = useState(p.saved),
    [status, say] = useState(""),
    [busy, block] = useState(false);
  useEffect(() => {
    if (
      new URLSearchParams(location.search).has("comment") &&
      location.pathname.endsWith(p.id)
    )
      queueMicrotask(() => open(true));
  }, [p.id]);
  const options = useRef<HTMLDetailsElement>(null);
  async function act(op: string) {
    if (busy) return;
    if (options.current) options.current.open = false;
    if (op === "edit") return edit();
    if (
      op === "delete" &&
      !confirm(
        "Delete this " +
          (p.published ? "post" : "draft") +
          "? Shared memories will stay.",
      )
    )
      return;
    block(true);
    say("");
    try {
      if (op === "copy") {
        await navigator.clipboard.writeText(
          location.origin + "/timeline/" + p.id,
        );
        say("Private link copied.");
        return;
      }
      await social(op, {
        post: p.id,
        version: p.version,
        value: op === "pin" ? !p.pinned : !marked,
      });
      if (op === "bookmark" && !saved) save(!marked);
      else reload();
    } catch (e) {
      say((e as Error).message);
    } finally {
      block(false);
    }
  }
  const bookmark = marked ? "Remove from Saved" : "Save Post";
  return (
    <div className="moment" role="article" data-post={p.id}>
      {p.pinned && (
        <small className="pinned">
          <Pin /> Pinned moment
        </small>
      )}
      <div className="byline">
        <Link href={p.mine ? "/profile" : "/profile/partner"}>
          <Avatar home={home} mine={p.mine} />
        </Link>
        <div className="author">
          <Link href={p.mine ? "/profile" : "/profile/partner"}>{name}</Link>
          {p.mood && (
            <>
              {" "}
              {p.mood === "Missing You"
                ? "is missing you"
                : "is feeling " + p.mood.toLowerCase()}{" "}
              {faces[moods.indexOf(p.mood)]}
            </>
          )}
          <div className="subline">
            {!p.published && "Private draft · "}
            <Time stamp={p.stamp} zone={home.zone} />
            {p.published &&
              new Date(p.updated) > new Date(p.published) &&
              " · Edited"}
            {p.location && (
              <>
                {" "}
                · <MapPin /> {p.location}
              </>
            )}
            {p.occasion && " · " + p.occasion}
          </div>
        </div>
        <details
          ref={options}
          className="postMenu"
          onKeyDown={(e) => {
            if (e.key === "Escape") e.currentTarget.open = false;
          }}
        >
          <summary aria-label="Post options">
            <Ellipsis />
          </summary>
          <div>
            {p.mine && (
              <>
                <button onClick={() => act("edit")}>
                  {p.published ? "Edit Post" : "Resume draft"}
                </button>
                {p.published && (
                  <button onClick={() => act("pin")}>
                    {p.pinned ? "Unpin Post" : "Pin Post"}
                  </button>
                )}
                <button onClick={() => act("delete")}>
                  {p.published ? "Delete Post" : "Delete draft"}
                </button>
              </>
            )}
            {p.published && (
              <>
                <button onClick={() => act("bookmark")}>{bookmark}</button>
                <button onClick={() => act("copy")}>Copy Private Link</button>
              </>
            )}
          </div>
        </details>
      </div>
      {p.body && (
        <div className="story">
          {more ? p.body : p.body.slice(0, 360)}
          {p.body.length > 360 && (
            <button onClick={() => expand(!more)}>
              {more ? "Show less" : "… See more"}
            </button>
          )}
        </div>
      )}
      {!!p.media.length && <Collage items={p.media} home={home} />}
      {p.gift && (
        <Link className="sharedGift" href={"/gifts/" + p.gift.id}>
          <GiftTile home={home} gift={p.gift} />
          Open Gift
        </Link>
      )}
      {!p.body && !p.gift && !p.media.length && <p>Attachment unavailable.</p>}
      {p.published ? (
        <div className="postActions">
          <ReactTo post={p.id} home={home} initial={p.reactions} />
          <button onClick={() => open(true)}>
            <MessageCircle />
            Comment{count ? " · " + count : ""}
          </button>
          <button
            aria-label={bookmark}
            aria-pressed={marked}
            disabled={busy}
            onClick={() => act("bookmark")}
          >
            <Bookmark fill={marked ? "currentColor" : "none"} />
            {marked ? "Saved" : "Save"}
          </button>
        </div>
      ) : (
        <button onClick={edit}>Resume draft</button>
      )}
      {status && <p role="status">{status}</p>}
      {comments && (
        <Thread
          home={home}
          post={p.id}
          close={() => open(false)}
          change={(n) => update((old) => old + n)}
        />
      )}
    </div>
  );
}
export function Timeline({ home, page }: { home: Home; page: string }) {
  const { pulse } = useContext(Updates),
    router = useRouter();
  const profile = page.startsWith("profile"),
    mine = page === "profile",
    person = mine ? home.me : home.partner,
    compact = page === "home";
  const tail = page.split("/")[1],
    scope = compact
      ? "home"
      : profile
        ? mine
          ? "me"
          : "partner"
        : tail === "saved" || tail === "drafts"
          ? tail
          : "all",
    id = tail?.length === 36 ? tail : undefined;
  const [tab, select] = useState("Posts"),
    [photos, list] = useState<Library>(),
    [query, filter] = useState<Record<string, string>>({}),
    [data, set] = useState<Page<Post>>(),
    [error, say] = useState(""),
    [version, bump] = useState(0),
    [busy, wait] = useState(false),
    [editor, compose] = useState<{ post?: Post; tool: number } | undefined>(
      page === "timeline/new" ? { tool: -1 } : undefined,
    );
  const restore = useRef<{ id: string; top: number } | null>(null);
  const [base, baseline] = useState<string | null>(),
    [newer, banner] = useState(false),
    anchor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pulse) return;
    const sync = async () => {
      if (base === undefined) baseline(pulse.latest);
      else if (
        base !== pulse.latest &&
        !data?.items.some((p) => p.id === pulse.latest)
      )
        banner(true);
    };
    sync();
  }, [pulse, base, data]);
  useEffect(() => {
    const ctrl = new AbortController();
    social<Page<Post>>("feed", { ...query, scope, id }, ctrl.signal)
      .then((r) => {
        if (!ctrl.signal.aborted) {
          set(r);
          say("");
        }
      })
      .catch((e) => {
        if (!ctrl.signal.aborted) say(e.message);
      });
    return () => ctrl.abort();
  }, [version, scope, id, query]);
  useLayoutEffect(() => {
    const old = restore.current;
    if (!old) return;
    const el = anchor.current?.querySelector('[data-post="' + old.id + '"]');
    if (el) {
      const main = el.closest("main")!;
      const delta = el.getBoundingClientRect().top - old.top;
      if (getComputedStyle(main).overflowY === "auto") main.scrollTop += delta;
      else window.scrollBy(0, delta);
    }
    restore.current = null;
  }, [data]);
  async function accept() {
    const first = Array.from(
      anchor.current?.querySelectorAll<HTMLElement>("[data-post]") || [],
    ).find((el) => el.getBoundingClientRect().bottom > 0);
    const pos = first?.getBoundingClientRect().top;
    try {
      const fresh = await social<Page<Post>>("feed", { ...query, scope });
      if (first?.dataset.post && pos !== undefined && pos < 100)
        restore.current = { id: first.dataset.post, top: pos };
      set((old) =>
        old &&
        fresh.cursor &&
        fresh.items.some(
          (p) => !p.pinned && old.items.some((o) => o.id === p.id),
        )
          ? {
              ...old,
              items: [
                ...fresh.items,
                ...old.items.filter(
                  (o) => !fresh.items.some((p) => p.id === o.id),
                ),
              ],
            }
          : fresh,
      );
      baseline(pulse?.latest);
      banner(false);
    } catch {
      say("Try loading new moments again.");
    }
  }
  function reload() {
    bump((v) => v + 1);
    refresh();
    banner(false);
    baseline(pulse?.latest);
  }
  async function next() {
    wait(true);
    try {
      const r = await social<Page<Post>>("feed", {
        ...query,
        id,
        scope,
        cursor: data?.cursor,
      });
      set({
        ...r,
        items: [...(data?.items || []), ...r.items].filter(
          (p, i, all) => all.findIndex((o) => o.id === p.id) === i,
        ),
      });
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const shortcut = (
    <Link className="writeLink" href="/timeline/new">
      <Feather />
      Share a Moment
    </Link>
  );
  if (compact)
    return (
      <section className="timelinePeek">
        <header>
          <h2>Our Timeline</h2>
          <Link href="/notifications" aria-label="Open notifications">
            <Bell />
            <Badge />
          </Link>
        </header>
        {data?.items.map((p) => (
          <Link className="peek" href={"/timeline/" + p.id} key={p.id}>
            <Avatar mine={p.mine} home={home} />
            <span>
              <b>{(p.mine ? home.me : home.partner).display_name}</b>{" "}
              {p.body || p.gift?.title || "Shared a memory"}
            </span>
            {p.media[0] && <img src={src(p.media[0].id)} alt="" />}
          </Link>
        ))}
        <Link href="/timeline">View Timeline</Link>
      </section>
    );
  async function gallery(more = false) {
    try {
      const r = await api<Library>("list", {
        tab: "Photos",
        who: scope,
        cursor: more ? photos?.cursor : undefined,
      });
      list({
        ...r,
        items: more ? [...(photos?.items || []), ...r.items] : r.items,
      });
    } catch {
      say("Unable to load photos.");
    }
  }
  return (
    <div className="flow" ref={anchor}>
      {profile ? (
        <div className="profileIntro">
          <Avatar home={home} mine={mine} />
          <h1>{person.display_name}</h1>
          <p>
            {person.nickname} · {data?.memories ?? 0} shared memories
          </p>
          <p>{person.bio}</p>
          {mine && (
            <>
              <a href="#profile-edit">Edit profile</a> ·{" "}
            </>
          )}
          <Link href={mine ? "/profile/partner" : "/profile"}>
            {mine ? home.partner.display_name + "’s profile" : "My profile"}
          </Link>
          <div className="rolltabs">
            {["Posts", "Photos", "About"].map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => {
                  select(t);
                  if (t === "Photos") gallery();
                }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <>
          <header>
            <div>
              <h1>Our Timeline</h1>
              <p>Little moments, big memories, and everything in between.</p>
            </div>
          </header>
          <div className="streamTabs">
            {[
              ["/timeline", "Timeline"],
              ["/timeline/saved", "Saved"],
              ["/timeline/drafts", "Drafts"],
            ].map(([href, title]) => (
              <Link
                key={title}
                href={href}
                aria-current={href === "/" + page ? "page" : undefined}
              >
                {title}
              </Link>
            ))}
            <Link href="/notifications" aria-label="Notifications">
              <Bell />
              <Badge />
            </Link>
          </div>
          {scope === "all" && !id ? (
            <div className="prompt">
              <div className="byline">
                <Avatar home={home} />
                <button onClick={() => compose({ tool: -1 })}>
                  What’s on your mind,{" "}
                  {home.me.nickname || home.me.display_name}?
                </button>
              </div>
              <Tools choose={(tool) => compose({ tool })} />
            </div>
          ) : (
            shortcut
          )}
          {!id && (
            <form
              className="findPosts"
              onSubmit={(e) => {
                e.preventDefault();
                filter(
                  Object.fromEntries(
                    [...new FormData(e.currentTarget)].filter(([, v]) => v),
                  ) as Record<string, string>,
                );
              }}
            >
              <input
                type="search"
                aria-label="Search timeline"
                placeholder="Search moments…"
                name="q"
                maxLength={200}
              />
              <button>Search</button>
              <details>
                <summary aria-label="Timeline filters">
                  <SlidersHorizontal />
                </summary>
                <div>
                  <select aria-label="Post author" name="who">
                    <option value="">Both of us</option>
                    <option value="me">{home.me.display_name}</option>
                    <option value="partner">{home.partner.display_name}</option>
                  </select>
                  <select aria-label="Feeling" name="mood">
                    <option value="">All feelings</option>
                    {moods.map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                  <select aria-label="Post type" name="kind">
                    <option value="">Any post</option>
                    <option value="photo">Photos</option>
                    <option value="video">Videos</option>
                    <option value="gift">Gifts</option>
                    <option value="saved">Saved</option>
                  </select>
                  <label>
                    From
                    <input type="date" name="from" />
                  </label>
                  <label>
                    Until
                    <input type="date" name="to" />
                  </label>
                  <button>Apply filters</button>
                  <button type="reset" onClick={() => filter({})}>
                    Reset
                  </button>
                </div>
              </details>
            </form>
          )}
        </>
      )}
      {error && (
        <p role="alert">
          {error} <button onClick={reload}>Retry</button>
        </p>
      )}
      {tab === "Photos" ? (
        <>
          <div className="pickMem">
            {photos?.items.map((f) => (
              <Link key={f.id} href={"/memories?open=" + f.id}>
                <img
                  src={src(f.id)}
                  alt={f.alt || f.caption || "Shared photo"}
                />
              </Link>
            ))}
          </div>
          {photos?.cursor && (
            <button onClick={() => gallery(true)}>More photos</button>
          )}
        </>
      ) : tab === "About" ? (
        <div className="moment">
          <h2>About {person.nickname || person.display_name}</h2>
          <p>{person.bio}</p>
          <p>Together since {home.start}</p>
        </div>
      ) : (
        <>
          {newer && scope === "all" && !id && (
            <button className="ocean fresh" onClick={accept}>
              New moments available
            </button>
          )}
          {!data && !error && <p>Gathering moments…</p>}
          {data && !data.items.length && (
            <div className="moment">
              <Feather />
              <h2>{id ? "Post unavailable" : "No moments here yet"}</h2>
              <p>
                {id
                  ? "This private link is no longer available."
                  : scope === "saved"
                    ? "Save a post to return to it here."
                    : "Share a thought or try different filters."}
              </p>
            </div>
          )}
          {data?.items.map((p) => (
            <Card
              key={p.id + "-" + p.version}
              p={p}
              home={home}
              saved={scope === "saved" || query.kind === "saved"}
              edit={() => compose({ post: p, tool: -1 })}
              reload={reload}
            />
          ))}
          {data?.cursor && (
            <button disabled={busy} onClick={next}>
              {busy ? "Loading…" : "Load more"}
            </button>
          )}
        </>
      )}
      {editor && (
        <Editor
          home={home}
          {...editor}
          close={() => {
            compose(undefined);
            if (tail === "new") router.replace("/timeline");
          }}
          done={(draft) => {
            compose(undefined);
            reload();
            if (!editor.post?.published)
              router.replace(draft ? "/timeline/drafts" : "/timeline");
          }}
        />
      )}
    </div>
  );
}
export function Notifications({ home }: { home: Home }) {
  const [data, set] = useState<Page<Notice>>(),
    [error, say] = useState(""),
    router = useRouter(),
    { pulse } = useContext(Updates);
  useEffect(() => {
    let current = true;
    social<Page<Notice>>("alerts")
      .then((r) => {
        if (current)
          set((old) =>
            old && old.items.length > 10
              ? {
                  ...old,
                  items: [
                    ...r.items,
                    ...old.items.filter(
                      (o) => !r.items.some((n) => n.id === o.id),
                    ),
                  ],
                }
              : r,
          );
      })
      .catch(() => say("Unable to load notifications."));
    return () => {
      current = false;
    };
  }, [pulse?.unread]);
  async function read(n?: Notice, go = false) {
    try {
      await social("read", { id: n?.id });
      set(
        (old) =>
          old && {
            ...old,
            items: old.items.map((i) =>
              !n || i.id === n.id ? { ...i, seen: true } : i,
            ),
          },
      );
      refresh();
      if (go && n?.gift) router.push("/gifts/" + n.gift);
      else if (go && n?.post)
        router.push(
          "/timeline/" + n.post + (n.reply ? "?comment=" + n.reply : ""),
        );
    } catch {
      say("Unable to mark as read.");
    }
  }
  const verbs: Record<string, string> = {
    gift: "sent you a gift",
    opened: "opened your gift",
    "gift reaction": "reacted to a gift",
    "gift comment": "commented on a gift",
    post: "shared a new moment",
    reaction: "reacted to a post",
    comment: "left a comment",
    reply: "replied to a comment",
    "comment reaction": "reacted to a comment",
  };
  return (
    <div className="flow">
      <header>
        <h1>
          Notifications <Badge />
        </h1>
        <button onClick={() => read()}>Mark all as read</button>
      </header>
      {error && <p role="alert">{error}</p>}
      {data?.items.length === 0 && <p>You’re all caught up.</p>}
      {data?.items.map((n) => (
        <div className="notice" key={n.id} data-unread={!n.seen}>
          <Avatar home={home} mine={false} />
          <div>
            <button onClick={() => read(n, true)}>
              {n.post || n.gift
                ? home.partner.display_name + " " + verbs[n.kind]
                : "This moment is no longer available."}
            </button>
            <Time stamp={n.stamp} zone={home.zone} />
          </div>
          {!n.seen && <button onClick={() => read(n)}>Mark as read</button>}
        </div>
      ))}
      {data?.cursor && (
        <button
          onClick={() =>
            social<Page<Notice>>("alerts", { cursor: data.cursor })
              .then((r) => set({ ...r, items: [...data.items, ...r.items] }))
              .catch(() => say("Unable to load notifications."))
          }
        >
          Load more
        </button>
      )}
    </div>
  );
}
