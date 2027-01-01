"use client";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import {
  Heart,
  Play,
  ChevronLeft,
  ChevronRight,
  X,
  Maximize,
  ZoomIn,
  ZoomOut,
  ImagePlus,
  FolderPlus,
  SlidersHorizontal,
  Check,
  Info,
} from "lucide-react";
import { hearts, type Memory, type Library, type Album } from "@/lib/media";
import type { Home } from "@/lib/core";
import { api, Face, Upload, src } from "./media-tools";
const tabs = [
  "All Memories",
  "Photos",
  "Videos",
  "Albums",
  "Favorites",
  "Recently Deleted",
];
const albumPath = "/memories/albums";
const clock = (at: string, zone: string) =>
  new Date(at).toLocaleString("en", {
    timeZone: zone,
    dateStyle: "medium",
    timeStyle: "short",
  });
function Empty() {
  return (
    <div className="emptyroll" role="status">
      <svg viewBox="0 0 160 90" aria-hidden>
        <rect
          x="35"
          y="11"
          width="88"
          height="68"
          rx="7"
          fill="var(--soft)"
          transform="rotate(-8 79 45)"
        />
        <path d="M41 65Q70 23 92 57T119 50V70H41" fill="var(--primary)" />
        <circle cx="94" cy="30" r="10" fill="var(--sun)" />
        <path
          d="M125 17l4-14 4 14 12 3-12 3-4 14-4-14-12-3Z"
          fill="var(--sun)"
        />
      </svg>
      <h2>Room for another moment</h2>
      <p>No matches here yet.</p>
    </div>
  );
}
export function Recent() {
  const [data, set] = useState<Library[]>();
  useEffect(() => {
    Promise.all(["recent", "today"].map((tab) => api<Library>("list", { tab })))
      .then(set)
      .catch(() => set([]));
  }, []);
  return (
    <div className="recent">
      {data?.map(({ items }, i) =>
        items.length ? (
          <div key={i}>
            {!!i && <h3>On This Day</h3>}
            <div className="mini">
              {items.map((f) => (
                <Link key={f.id} href={"/memories?open=" + f.id}>
                  <img src={src(f.id)} alt={f.caption || "View memory"} />
                </Link>
              ))}
            </div>
          </div>
        ) : null,
      )}
      {data && !data[0]?.items.length && (
        <p>Your first photo will find a home here.</p>
      )}
      <Link href="/memories">View All Memories</Link> ·{" "}
      <Link href="/memories/upload">Upload Memories</Link>
    </div>
  );
}
export function Memories({ page, home }: { page: string; home: Home }) {
  const album = page.split("/")[2],
    upload = page.endsWith("/upload");
  const [tab, choose] = useState(
      page === "memories/albums" ? "Albums" : tabs[0],
    ),
    [data, set] = useState<Library>(),
    [params, filter] = useState<{ old?: boolean }>({}),
    [error, say] = useState(""),
    [loading, wait] = useState(true),
    [busy, block] = useState(false),
    [index, open] = useState(-1),
    [edit, change] = useState<Album>(),
    [selection, select] = useState<string[]>(),
    [adding, assign] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    first = useRef(true);
  const items = data?.items || [],
    albums = data?.albums || [],
    a = albums.find((b) => b.id === album),
    trash = tab === tabs[5],
    current = items[index];
  const name = (mine: boolean) => (mine ? home.me : home.partner).display_name;
  async function load(more = false, refresh = false) {
    const request = { ...params, tab, album: adding ? undefined : album };
    const result = await api<Library>("list", {
      ...request,
      cursor: more ? data?.cursor : undefined,
    });
    if (more) result.items = [...items, ...result.items].slice(-96);
    if (refresh && current && items.length > 24) {
      const updated = await api<Library>("list", {
        ...request,
        id: current.id,
      });
      set({
        items: items.flatMap((f) =>
          f.id === current.id ? updated.items : [f],
        ),
        albums: updated.albums,
        cursor: data?.cursor,
      });
      if (!updated.items.length) open(-1);
      return;
    }
    if (refresh && current) {
      const found = result.items.findIndex((f) => f.id === current.id);
      open(found);
    }
    set(result);
  }
  useEffect(() => {
    let active = true;
    const start = async () => {
      wait(true);
      say("");
      set(undefined);
      select(adding ? [] : undefined);
      try {
        const initial =
          first.current && new URLSearchParams(location.search).get("tab");
        if (initial && tabs.includes(initial) && initial !== tab) {
          first.current = false;
          choose(initial);
          return;
        }
        const deep = first.current
          ? new URLSearchParams(location.search).get("open")
          : null;
        const result = await api<Library>("list", {
          ...params,
          tab,
          album: adding ? undefined : album,
          id: deep || undefined,
        });
        if (active) {
          set(result);
          first.current = false;
          if (deep) open(result.items.findIndex((f) => f.id === deep));
        }
      } catch {
        if (active) say("Could not load memories.");
      } finally {
        if (active) wait(false);
      }
    };
    start();
    return () => {
      active = false;
    };
  }, [params, tab, album, adding]);
  async function act(op: string, fields: object = {}, go?: string) {
    block(true);
    say("");
    try {
      const r = await api(op, fields);
      if (go) {
        location.assign(go === "new" ? albumPath + "/" + r.id : go);
        return;
      }
      await load(false, true);
      select(undefined);
      assign(false);
      dialog.current?.close();
    } catch (e) {
      say((e as Error).message);
    } finally {
      block(false);
    }
  }
  function start(b?: Album) {
    change(b);
    dialog.current?.showModal();
  }
  const actions = (
    <div className="tools">
      <Link
        className="pill"
        href={"/memories/upload" + (album ? "?album=" + album : "")}
      >
        <ImagePlus />
        Upload Memories
      </Link>
      <button onClick={() => start()}>
        <FolderPlus />
        Create Album
      </button>
    </div>
  );
  if (upload && data)
    return (
      <Upload
        albums={albums}
        album={new URLSearchParams(location.search).get("album") || undefined}
      />
    );
  const selected = items.filter((f) => selection?.includes(f.id)),
    mine = selected.every((f) => f.mine);
  const ids = { ids: selection, album };
  return (
    <div className="library">
      {album && <Link href={albumPath}>‹ Albums</Link>}
      <header>
        <div>
          <h1>{a?.title || "Our Memories"}</h1>
          <p>{a ? a.description : "Every little moment, kept close."}</p>
        </div>
        {actions}
      </header>
      {a && (
        <>
          <p>
            {a.starts} {a.ends && " – " + a.ends} · {a.photos} photos ·{" "}
            {a.videos} videos · Created by {name(a.mine)},{" "}
            {clock(a.created, home.zone)} · Updated{" "}
            {clock(a.updated, home.zone)}
          </p>
          <div className="tools">
            <button onClick={() => assign(!adding)}>
              {adding ? "Cancel adding" : "Add existing memories"}
            </button>
            {a.mine && !adding && (
              <>
                <button onClick={() => start(a)}>Edit album</button>
                <button
                  onClick={() =>
                    confirm("Delete album and keep all memories?") &&
                    act("drop", { id: a.id }, albumPath)
                  }
                >
                  Delete album
                </button>
              </>
            )}
          </div>
        </>
      )}
      {!album && (
        <div className="rolltabs">
          {tabs.map((t) =>
            t === "Albums" ? (
              <Link
                aria-current={t === tab ? "page" : undefined}
                key={t}
                href={albumPath}
              >
                {t}
              </Link>
            ) : page === "memories/albums" ? (
              <Link key={t} href={"/memories?tab=" + encodeURIComponent(t)}>
                {t}
              </Link>
            ) : (
              <button
                key={t}
                aria-pressed={tab === t}
                onClick={() => choose(t)}
              >
                {t}
              </button>
            ),
          )}
        </div>
      )}
      {tab !== "Albums" && (
        <>
          <form
            className="tools searchroll"
            onSubmit={(e) => {
              e.preventDefault();
              filter({
                ...Object.fromEntries(
                  [...new FormData(e.currentTarget)].filter(([, v]) => v),
                ),
                old: params.old,
              });
            }}
          >
            <input
              name="q"
              type="search"
              maxLength={100}
              placeholder="Caption, album or location"
              aria-label="Search memories"
            />
            <select
              aria-label="Order"
              onChange={(e) =>
                filter({ ...params, old: e.target.value === "old" })
              }
            >
              <option>Newest</option>
              <option value="old">Oldest</option>
            </select>
            <details>
              <summary>
                <SlidersHorizontal /> Filters
              </summary>
              <div className="tools">
                <label>
                  From
                  <input type="date" name="starts" />
                </label>
                <label>
                  Until
                  <input type="date" name="ends" />
                </label>
                <select name="who" aria-label="Uploader">
                  <option value="">Both of us</option>
                  <option value="me">{name(true)}</option>
                  <option value="partner">{name(false)}</option>
                </select>
              </div>
            </details>
            <button>Search</button>
            <button
              type="button"
              onClick={() => select(selection ? undefined : [])}
            >
              {selection ? "Done" : "Select"}
            </button>
          </form>
          {trash && (
            <p>
              Only your deleted items appear here. After 30 days they’re removed
              forever.
            </p>
          )}
          {selection && (
            <div className="tools bulk">
              {selection.length} selected
              {!!selection.length &&
                (trash ? (
                  <>
                    <button onClick={() => act("restore", ids)}>Restore</button>
                    {selection.length === 1 && (
                      <button
                        onClick={() =>
                          confirm(
                            "Permanently delete this memory and every copy in storage?",
                          ) && act("purge", { id: selection[0] })
                        }
                      >
                        Delete forever
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {adding ? (
                      <button onClick={() => act("add", ids)}>
                        Add to album
                      </button>
                    ) : (
                      <select
                        aria-label="Add to album"
                        value=""
                        onChange={(e) =>
                          act("add", { ...ids, album: e.target.value })
                        }
                      >
                        <option value="">Add to album</option>
                        {albums.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.title}
                          </option>
                        ))}
                      </select>
                    )}
                    {a && !adding && (a.mine || mine) && (
                      <button onClick={() => act("remove", ids)}>
                        Remove from album
                      </button>
                    )}
                    {mine && (
                      <button
                        onClick={() =>
                          confirm("Move to Recently Deleted for 30 days?") &&
                          act("delete", ids)
                        }
                      >
                        Move to trash
                      </button>
                    )}
                    <button
                      disabled={selected.length > 5}
                      onClick={() =>
                        selected.forEach((f, i) =>
                          setTimeout(() => {
                            const a = document.createElement("a");
                            a.href = src(f.id, "display") + "&download";
                            a.download = "";
                            a.click();
                          }, 500 * i),
                        )
                      }
                    >
                      Download copies (max 5)
                    </button>
                  </>
                ))}
            </div>
          )}
        </>
      )}
      {loading ? (
        <div className="tiles" aria-label="Loading memories">
          {Array.from({ length: 8 }, (_, i) => (
            <div className="shimmer" key={i} />
          ))}
        </div>
      ) : error ? (
        <p role="alert">
          {error} <button onClick={() => filter({ ...params })}>Retry</button>
        </p>
      ) : album && !a ? (
        <p>Album unavailable.</p>
      ) : tab === "Albums" ? (
        <div className="albumgrid">
          {albums.map((b) => (
            <Link key={b.id} href={albumPath + "/" + b.id}>
              {b.cover ? <img src={src(b.cover)} alt="" /> : <Empty />}
              <h2>{b.title}</h2>
              <p>
                {b.photos} photos · {b.videos} videos
              </p>
            </Link>
          ))}
          {!albums.length && <Empty />}
        </div>
      ) : (
        <>
          {!items.length && <Empty />}
          {items.map((f, i) =>
            i && items[i - 1].day.slice(0, 7) === f.day.slice(0, 7) ? null : (
              <div key={f.id} className="month">
                <h2>
                  {new Date(f.day + "T12:00Z").toLocaleDateString("en", {
                    month: "long",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </h2>
                <div className="tiles">
                  {items
                    .filter((v) => v.day.slice(0, 7) === f.day.slice(0, 7))
                    .map((v) => (
                      <button
                        key={v.id}
                        aria-pressed={selection?.includes(v.id)}
                        onClick={() => {
                          if (selection || trash) {
                            const old = selection || [];
                            select(
                              old.includes(v.id)
                                ? old.filter((id) => id !== v.id)
                                : [...old, v.id].slice(0, 50),
                            );
                          } else open(items.indexOf(v));
                        }}
                      >
                        {trash ? (
                          <span>
                            {v.caption || v.day}
                            <br />
                            Deleted {clock(v.deleted, home.zone)}
                          </span>
                        ) : (
                          <img
                            loading="lazy"
                            src={src(v.id)}
                            alt={v.alt || v.caption || "Memory " + v.day}
                          />
                        )}
                        {!!v.duration && (
                          <small>
                            <Play />
                            {Math.floor(v.duration / 60)}:
                            {String(Math.floor(v.duration % 60)).padStart(
                              2,
                              "0",
                            )}
                          </small>
                        )}
                        {v.favorite && <Heart fill="white" />}
                        {selection?.includes(v.id) && <Check />}
                      </button>
                    ))}
                </div>
              </div>
            ),
          )}
          {data?.cursor && (
            <button
              className="pill"
              disabled={busy}
              onClick={() => {
                block(true);
                load(true)
                  .catch(() => say("Try again."))
                  .finally(() => block(false));
              }}
            >
              Load more
            </button>
          )}
        </>
      )}
      <dialog ref={dialog} aria-label="Album">
        <form
          className="fields"
          key={edit?.id || "new"}
          onSubmit={(e) => {
            e.preventDefault();
            act(
              "album",
              {
                id: edit?.id,
                ...Object.fromEntries(
                  [...new FormData(e.currentTarget)].filter(
                    ([k, v]) => v || k === "description",
                  ),
                ),
              },
              edit ? undefined : "new",
            );
          }}
        >
          <h2>{edit ? "Edit album" : "Create Album"}</h2>
          <label>
            Album title
            <input
              name="title"
              required
              maxLength={100}
              defaultValue={edit?.title}
            />
          </label>
          <label>
            Description
            <textarea
              name="description"
              maxLength={500}
              defaultValue={edit?.description}
            />
          </label>
          <label>
            Start date
            <input
              type="date"
              name="starts"
              defaultValue={edit?.starts || ""}
            />
          </label>
          <label>
            End date
            <input type="date" name="ends" defaultValue={edit?.ends || ""} />
          </label>
          {edit && (
            <label>
              Cover
              <select name="asset">
                <option value="">Keep current</option>
                {items
                  .filter((f) => !f.duration)
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.caption || f.day}
                    </option>
                  ))}
              </select>
            </label>
          )}
          {error}
          <button className="pill" disabled={busy}>
            Save album
          </button>
          <button type="button" onClick={() => dialog.current?.close()}>
            Cancel
          </button>
        </form>
      </dialog>
      {current && (
        <Viewer
          f={current}
          busy={busy}
          error={error}
          home={home}
          close={() => open(-1)}
          step={(n) => open(Math.min(items.length - 1, Math.max(0, index + n)))}
          act={act}
        />
      )}
    </div>
  );
}
export function Viewer({
  f,
  busy,
  error,
  home,
  close,
  step,
  act,
}: {
  f: Memory;
  busy: boolean;
  error: string;
  home: Home;
  close: () => void;
  step: (n: number) => void;
  act: (op: string, fields: object) => Promise<void>;
}) {
  const ref = useRef<HTMLDialogElement>(null),
    touch = useRef(0),
    [zoom, set] = useState(1),
    [panel, toggle] = useState(false);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const name = (mine: boolean) => (mine ? home.me : home.partner).display_name;
  function move(n: number) {
    set(1);
    step(n);
  }
  const send = (op: string, fields = {}) => act(op, { id: f.id, ...fields });
  return (
    <dialog
      className="lightbox"
      ref={ref}
      aria-label="Memory viewer"
      onClose={close}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).closest("input,video")) return;
        if (e.key === "ArrowLeft") move(-1);
        if (e.key === "ArrowRight") move(1);
      }}
    >
      <div className="tools">
        <button aria-label="Close viewer" onClick={() => ref.current?.close()}>
          <X />
        </button>
        <button
          disabled={busy}
          aria-label="Favorite"
          aria-pressed={f.favorite}
          onClick={() => send("favorite", { favorite: !f.favorite })}
        >
          <Heart fill={f.favorite ? "currentColor" : "none"} />
        </button>
        {!f.duration && (
          <>
            <button
              aria-label="Zoom out"
              onClick={() => set(Math.max(1, zoom - 0.5))}
            >
              <ZoomOut />
            </button>
            <button
              aria-label="Zoom in"
              onClick={() => set(Math.min(4, zoom + 0.5))}
            >
              <ZoomIn />
            </button>
          </>
        )}
        <button
          aria-label="Fullscreen"
          onClick={() =>
            document.fullscreenElement
              ? document.exitFullscreen()
              : ref.current?.querySelector(".stage")?.requestFullscreen?.()
          }
        >
          <Maximize />
        </button>
        <button
          aria-label="Information and comments"
          onClick={() => toggle(!panel)}
        >
          <Info />
        </button>
      </div>
      <div
        className="stage"
        onTouchStart={(e) =>
          (touch.current = e.touches.length === 1 ? e.touches[0].clientX : -1)
        }
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - touch.current;
          if (touch.current >= 0 && zoom === 1 && Math.abs(dx) > 65)
            move(dx < 0 ? 1 : -1);
        }}
      >
        <button aria-label="Previous" onClick={() => move(-1)}>
          <ChevronLeft />
        </button>
        <div>
          {f.duration ? (
            <video
              key={f.id}
              src={src(f.id, "display")}
              poster={src(f.id)}
              controls
              playsInline
              preload="metadata"
            />
          ) : (
            <img
              src={src(f.id, "display")}
              style={{ width: zoom * 100 + "%", height: zoom * 100 + "%" }}
              alt={f.alt || f.caption}
            />
          )}
        </div>
        <button aria-label="Next" onClick={() => move(1)}>
          <ChevronRight />
        </button>
      </div>
      <div className={"sheet " + (panel ? "expanded" : "")}>
        <h2>{f.caption || f.day}</h2>
        <p>
          <Face mine={f.mine} />
          {name(f.mine)} · {f.taken || f.day} · {f.location}
        </p>
        <p>{f.alt}</p>
        <small>
          Uploaded {clock(f.created, home.zone)} · {f.albums.join(", ")}
        </small>
        <div className="tools">
          <a href={src(f.id, "display") + "&download"}>
            Download {f.duration ? "video" : "without EXIF"}
          </a>
          <a href={src(f.id, "original")}>Original</a>
        </div>
        <small>Originals may include GPS and EXIF data.</small>
        <div className="tools">
          {hearts.map((body) => {
            const mine = f.reactions.some((r) => r.mine && r.body === body);
            return (
              <button
                key={body}
                disabled={busy}
                aria-pressed={mine}
                onClick={() => send("react", { body: mine ? undefined : body })}
              >
                {body}
              </button>
            );
          })}
        </div>
        {f.reactions.map((r) => (
          <span key={String(r.mine)}>
            {name(r.mine)} {r.body}{" "}
          </span>
        ))}
        <h3>Comments</h3>
        {f.comments.map((c) => (
          <div key={c.id}>
            <Face mine={c.mine} />
            <b>{name(c.mine)}</b> · <small>{clock(c.at, home.zone)}</small>
            <p>{c.body}</p>
            {c.mine && (
              <>
                <button
                  disabled={busy}
                  onClick={() => {
                    const body = prompt("Edit comment", c.body);
                    if (body) send("comment", { comment: c.id, body });
                  }}
                >
                  Edit
                </button>
                <button
                  disabled={busy}
                  onClick={() => send("erase", { comment: c.id })}
                >
                  Delete
                </button>
              </>
            )}
          </div>
        ))}
        <form
          key={f.id}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            send("comment", { body: new FormData(form).get("body") });
            form.reset();
          }}
        >
          <input
            required
            maxLength={500}
            name="body"
            aria-label="Comment"
            placeholder="Leave a little note…"
          />
          <button disabled={busy}>{busy ? "Saving…" : "Post comment"}</button>
        </form>
        {error}
      </div>
    </dialog>
  );
}
