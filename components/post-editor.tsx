"use client";
/* eslint-disable @next/next/no-img-element */
import { useContext, useEffect, useRef, useState } from "react";
import {
  Images,
  ImagePlus,
  Smile,
  MapPin,
  Gift,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";
import { Avatar, social, Updates } from "./social";
import { api, send, src, GiftCover } from "./media-tools";
import { Art } from "./gifts/art";
import {
  moods,
  faces,
  type Post,
  type Thumb,
  type GiftRef,
} from "@/lib/timeline";
import type { Home } from "@/lib/core";
import { types, type Library } from "@/lib/media";
export const shortcuts = [
  ["Photo or Video", ImagePlus],
  ["Add Memory", Images],
  ["Feeling", Smile],
  ["Location", MapPin],
  ["Share Gift", Gift],
] as const;
export function Tools({ choose }: { choose: (i: number) => void }) {
  return (
    <div className="postTools">
      {shortcuts.map(([label, Icon], i) => (
        <button
          key={label}
          type="button"
          title={label}
          aria-label={label}
          onClick={() => choose(i)}
        >
          <Icon />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
export function GiftTile({ gift, home }: { gift: GiftRef; home: Home }) {
  return (
    <div className="giftTile">
      <GiftCover id={gift.id}>
        <Art theme={gift.cover} />
      </GiftCover>
      <div>
        <small>
          From {gift.mine ? home.me.display_name : home.partner.display_name}{" "}
          {gift.occasion}
        </small>
        <b>{gift.title}</b>
      </div>
    </div>
  );
}
export function Editor({
  home,
  post,
  tool,
  close,
  done,
}: {
  home: Home;
  post?: Post;
  tool: number;
  close: () => void;
  done: (draft: boolean) => void;
}) {
  const { limits } = useContext(Updates),
    dialog = useRef<HTMLDialogElement>(null),
    dirty = useRef(false),
    id = useRef(post?.id),
    abort = useRef<AbortController | null>(null);
  const [body, set] = useState(post?.body || ""),
    [media, attach] = useState<Thumb[]>(post?.media || []),
    [gift, share] = useState(post?.gift),
    [mood, feel] = useState<string>(post?.mood || ""),
    [location, place] = useState(post?.location || ""),
    [date, when] = useState(post?.occasion || ""),
    [tab, choose] = useState(tool),
    [library, list] = useState<Library>(),
    [gifts, options] = useState<GiftRef[]>(),
    [error, say] = useState(""),
    [busy, wait] = useState(false),
    [percent, progress] = useState(-1),
    [failed, retry] = useState<File[]>([]);
  useEffect(() => {
    dialog.current?.showModal();
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      abort.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (tab === 1)
      api<Library>("list")
        .then(list)
        .catch(() => say("Unable to load memories."));
    if (tab === 4)
      social<GiftRef[]>("gifts")
        .then(options)
        .catch(() => say("Unable to load gifts."));
  }, [tab]);
  function cancel() {
    if (
      !dirty.current ||
      confirm(
        "Discard your unsaved post? Shared uploads will stay in Memories.",
      )
    ) {
      dirty.current = false;
      dialog.current?.close();
      close();
    }
  }
  async function save(draft: boolean) {
    if (busy) return;
    wait(true);
    say("");
    try {
      await social("write", {
        id: (id.current ??= crypto.randomUUID()),
        version: post?.version,
        draft,
        body,
        mood: mood || undefined,
        location,
        occasion: date || undefined,
        media: media.map((f) => f.id),
        gift: gift?.id,
      });
      dirty.current = false;
      dialog.current?.close();
      done(draft);
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function upload(files: File[]) {
    if (files.length + media.length > limits.assets)
      return say("Choose up to " + limits.assets + " attachments.");
    dirty.current = true;
    wait(true);
    say("");
    retry([]);
    progress(0);
    const controller = (abort.current = new AbortController());
    for (const [i, file] of files.entries()) {
      if (controller.signal.aborted) break;
      try {
        const asset = await send(file, {}, controller.signal, (n) =>
          progress(Math.floor((i * 100 + n) / files.length)),
        );
        attach((old) => [
          ...old,
          {
            id: asset,
            duration: file.type.startsWith("video") ? 1 : 0,
            alt: "New upload",
          },
        ]);
      } catch (e) {
        retry((prev) => [...prev, file]);
        say((e as Error).message);
      }
    }
    abort.current = null;
    wait(false);
    progress(-1);
  }
  function move(i: number, j: number) {
    dirty.current = true;
    const next = [...media];
    next.splice(j, 0, ...next.splice(i, 1));
    attach(next);
  }
  return (
    <dialog
      ref={dialog}
      className="postEditor"
      aria-label="Post composer"
      onCancel={(e) => {
        e.preventDefault();
        cancel();
      }}
    >
      <header>
        <h2>
          {post?.published
            ? "Edit Post"
            : post
              ? "Resume draft"
              : "Share a Moment"}
        </h2>
        <button aria-label="Close composer" onClick={cancel}>
          <X />
        </button>
      </header>
      <div className="byline">
        <Avatar home={home} />
        <b>{home.me.display_name}</b>
        {mood && (
          <button
            onClick={() => {
              dirty.current = true;
              feel("");
            }}
          >
            {faces[moods.indexOf(mood as (typeof moods)[number])]} {mood} ×
          </button>
        )}
      </div>
      <fieldset disabled={busy} onChange={() => (dirty.current = true)}>
        <textarea
          aria-label="Post text"
          value={body}
          onChange={(e) => set(e.target.value)}
          placeholder="Something you want to tell your love?"
          maxLength={limits.text}
        />
        {limits.text - body.length <= 300 && (
          <small>{limits.text - body.length} characters left</small>
        )}
        <div className="attachStrip">
          {media.map((f, i) => (
            <div key={f.id}>
              <img src={src(f.id)} alt={f.alt || "Attachment"} />
              <div>
                <button
                  aria-label="Move earlier"
                  disabled={!i}
                  onClick={() => move(i, i - 1)}
                >
                  <ChevronLeft />
                </button>
                <button
                  aria-label="Remove attachment"
                  onClick={() => {
                    attach(media.filter((x) => x !== f));
                    dirty.current = true;
                  }}
                >
                  <X />
                </button>
                <button
                  aria-label="Move later"
                  disabled={i === media.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
            </div>
          ))}
        </div>
        {gift && (
          <>
            <GiftTile home={home} gift={gift} />
            <button
              onClick={() => {
                share(null);
                dirty.current = true;
              }}
            >
              Remove gift
            </button>
          </>
        )}
        <Tools choose={(i) => choose(tab === i ? -1 : i)} />
        {tab === 0 && (
          <div className="shareWarn">
            <strong>Uploads go straight to shared Memories.</strong>
            <p>
              Your partner can see them even if you save a draft or discard this
              post.
            </p>
            <input
              type="file"
              multiple
              aria-label="Upload shared files"
              accept={types.join(",")}
              onChange={(e) => {
                upload(Array.from(e.target.files || []));
                e.target.value = "";
              }}
            />
            {!!failed.length && (
              <button onClick={() => upload(failed)}>
                Retry failed uploads
              </button>
            )}
          </div>
        )}
        {tab === 1 && (
          <>
            <div className="pickMem">
              {library?.items.map((f) => (
                <button
                  key={f.id}
                  aria-pressed={media.some((x) => x.id === f.id)}
                  onClick={() => {
                    dirty.current = true;
                    if (media.some((x) => x.id === f.id))
                      attach(media.filter((x) => x.id !== f.id));
                    else if (media.length < limits.assets)
                      attach([...media, f]);
                    else say("Attachment limit reached.");
                  }}
                >
                  <img src={src(f.id)} alt={f.caption || f.day} />
                  {!!f.duration && <small>Video</small>}
                </button>
              ))}
            </div>
            {!library?.items.length && <p>No memories to choose yet.</p>}
            {library?.cursor && (
              <button
                onClick={() =>
                  api<Library>("list", { cursor: library.cursor })
                    .then(list)
                    .catch(() => say("Retry loading memories."))
                }
              >
                More memories
              </button>
            )}
          </>
        )}
        {tab === 2 && (
          <div className="moods">
            {moods.map((m, i) => (
              <button
                key={m}
                aria-pressed={m === mood}
                onClick={() => {
                  feel(m === mood ? "" : m);
                  dirty.current = true;
                  choose(-1);
                }}
              >
                {faces[i]} {m}
              </button>
            ))}
          </div>
        )}
        {(tab === 3 || location) && (
          <label>
            Location
            <input
              value={location}
              maxLength={limits.location}
              onChange={(e) => place(e.target.value)}
            />
          </label>
        )}
        {tab === 4 && (
          <>
            {gifts?.map((g) => (
              <button
                className="chooseGift"
                key={g.id}
                onClick={() => {
                  share(g);
                  dirty.current = true;
                  choose(-1);
                }}
              >
                <GiftTile gift={g} home={home} />
              </button>
            ))}
            {!gifts?.length && <p>Only delivered gifts can be shared.</p>}
          </>
        )}
        <label className="occasion">
          Occasion date
          <input
            type="date"
            value={date}
            onChange={(e) => when(e.target.value)}
          />
        </label>
      </fieldset>
      {busy && percent >= 0 && (
        <>
          <progress value={percent} max={100} />
          <button onClick={() => abort.current?.abort()}>Cancel upload</button>
        </>
      )}
      <p role="alert">{error}</p>
      <div className="publish">
        {!post?.published && (
          <button disabled={busy} onClick={() => save(true)}>
            Save as Draft
          </button>
        )}
        <button className="ocean" disabled={busy} onClick={() => save(false)}>
          {busy
            ? "Working…"
            : post?.published
              ? "Save changes"
              : "Publish Post"}
        </button>
      </div>
    </dialog>
  );
}
