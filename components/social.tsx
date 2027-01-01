"use client";
import {
  useState,
  useEffect,
  useRef,
  createContext,
  useContext,
  type ReactNode,
} from "react";
import { Heart, Send, X } from "lucide-react";
import type { Home } from "@/lib/core";
import {
  icons,
  reactions,
  type Pulse,
  type Reaction,
  type Reply,
  type Page,
  type Limits,
} from "@/lib/timeline";
import { Face } from "./media-tools";
export async function social<T = unknown>(
  op: string,
  fields: object = {},
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/timeline", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ op, ...fields }),
    signal,
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Unable to connect.");
  return data;
}
export function refresh() {
  window.dispatchEvent(new Event("moments"));
}
export const Updates = createContext<{ pulse?: Pulse; limits: Limits }>({
  limits: { text: 5000, location: 120, assets: 10, seconds: 45 },
});
export function Watch({
  limits,
  children,
}: {
  limits: Limits;
  children: ReactNode;
}) {
  const [pulse, set] = useState<Pulse>();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>,
      pending: AbortController | undefined,
      delay = limits.seconds;
    async function poll() {
      clearTimeout(timer);
      pending?.abort();
      if (document.hidden) return;
      const req = (pending = new AbortController());
      try {
        const p = await social<Pulse>("pulse", {}, req.signal);
        if (!req.signal.aborted) {
          set(p);
          delay = limits.seconds;
        }
      } catch {
        if (req.signal.aborted) return;
        delay = Math.min(300, delay * 2);
      }
      if (!req.signal.aborted) timer = setTimeout(poll, delay * 1000);
    }
    poll();
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("moments", poll);
    return () => {
      clearTimeout(timer);
      pending?.abort();
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("moments", poll);
    };
  }, [limits.seconds]);
  return (
    <Updates.Provider value={{ pulse, limits }}>{children}</Updates.Provider>
  );
}
export function Badge() {
  const n = useContext(Updates).pulse?.unread;
  return n ? (
    <span className="noticeDot" aria-label={n + " unread"}>
      {n}
    </span>
  ) : null;
}
export function Avatar({ home, mine = true }: { home: Home; mine?: boolean }) {
  return (
    <span className="avatar">
      <Face
        mine={mine}
        initial={(mine ? home.me : home.partner).display_name[0]}
      />
    </span>
  );
}
export function Time({ stamp, zone }: { stamp: string; zone: string }) {
  const [full, set] = useState(false),
    d = new Date(stamp),
    exact = d.toLocaleString("en", {
      timeZone: zone,
      dateStyle: "medium",
      timeStyle: "short",
    });
  const [now, tick] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => tick(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  const minutes = Math.floor((now - d.getTime()) / 60000);
  return (
    <button
      type="button"
      className="when"
      title={exact}
      onClick={() => set(!full)}
    >
      {full || minutes >= 10080
        ? exact
        : minutes < 1
          ? "Just now"
          : minutes < 60
            ? minutes + "m ago"
            : minutes < 1440
              ? Math.floor(minutes / 60) + "h ago"
              : Math.floor(minutes / 1440) + "d ago"}
    </button>
  );
}
export function ReactTo({
  home,
  post,
  reply,
  initial,
}: {
  home: Home;
  post: string;
  reply?: string;
  initial: Reaction[];
}) {
  const [items, set] = useState(initial),
    [open, toggle] = useState(false),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  const mine = items.find((r) => r.mine)?.emoji,
    trigger = useRef<HTMLButtonElement>(null);
  async function choose(emoji?: Reaction["emoji"]) {
    const old = items;
    wait(true);
    say("");
    toggle(false);
    trigger.current?.focus();
    set([
      ...items.filter((r) => !r.mine),
      ...(emoji ? [{ mine: true, emoji }] : []),
    ]);
    try {
      await social("react", { post, reply, emoji });
    } catch {
      set(old);
      say("Could not react. Try again.");
    } finally {
      wait(false);
    }
  }
  return (
    <div
      className="reactor"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.preventDefault();
          toggle(false);
          trigger.current?.focus();
        }
      }}
    >
      {!!items.length && (
        <div className="whoReacted">
          {items.map((r) => (
            <span key={String(r.mine)} title={r.emoji}>
              {icons[reactions.indexOf(r.emoji)]}{" "}
              {r.mine ? "You" : home.partner.display_name}
            </span>
          ))}
        </div>
      )}
      <button
        ref={trigger}
        disabled={busy}
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <Heart fill={mine ? "currentColor" : "none"} />
        {mine || "React"}
      </button>
      {open && (
        <div className="pickReact" role="group" aria-label="Choose reaction">
          {reactions.map((r, i) => (
            <button
              key={r}
              aria-label={r}
              title={r}
              aria-pressed={mine === r}
              onClick={() => choose(mine === r ? undefined : r)}
            >
              {icons[i]}
            </button>
          ))}
          {mine && <button onClick={() => choose()}>Remove</button>}
        </div>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
export function Thread({
  home,
  post,
  close,
  change,
}: {
  home: Home;
  post: string;
  close: () => void;
  change: (n: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    token = useRef(""),
    [body, set] = useState(""),
    [parent, respond] = useState<string>(),
    [editing, edit] = useState<Reply>(),
    [highlight, focus] = useState<Reply>(),
    [pages, save] = useState<Record<string, Page<Reply>>>({}),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  async function load(root = "", more = false) {
    const p = await social<Page<Reply>>("thread", {
      post,
      parent: root || undefined,
      cursor: more ? pages[root]?.cursor : undefined,
    });
    save((prev) => ({
      ...prev,
      [root]: {
        ...p,
        items: more
          ? [...prev[root].items, ...p.items].filter(
              (v, i, all) => all.findIndex((r) => r.id === v.id) === i,
            )
          : p.items,
      },
    }));
  }
  useEffect(() => {
    dialog.current?.showModal();
    const target = new URLSearchParams(location.search).get("comment");
    if (target && location.pathname.endsWith(post))
      social<Page<Reply>>("thread", { post, reply: target })
        .then((p) => focus(p.items[0]))
        .catch(() => say("That comment is no longer available."));
    social<Page<Reply>>("thread", { post })
      .then((p) => save({ "": p }))
      .catch(() => say("Unable to load comments."));
  }, [post]);
  function reset() {
    set("");
    respond(undefined);
    edit(undefined);
    token.current = "";
  }
  async function submit(remove?: Reply) {
    if (busy) return;
    const target = remove || editing,
      root = target?.parent || parent || "";
    wait(true);
    say("");
    try {
      const id = target?.id || (token.current ||= crypto.randomUUID());
      await social(remove ? "erase" : "comment", {
        post,
        id,
        version: target?.version,
        parent: parent || undefined,
        body: remove ? "" : body,
      });
      const mutate = (r: Reply) =>
        r.id !== id
          ? r
          : { ...r, body: remove ? "" : body, version: r.version + 1 };
      if (target)
        save((prev) => ({
          ...prev,
          [target.parent || ""]: {
            ...prev[target.parent || ""],
            items: prev[target.parent || ""].items
              .map(mutate)
              .filter((r) => r.body || r.children),
          },
        }));
      else {
        const newReply = {
          id,
          body,
          mine: true,
          parent,
          children: 0,
          version: 1,
          reactions: [],
          stamp: new Date().toISOString(),
          updated: new Date().toISOString(),
        };
        if (root && !pages[root]) await load(root);
        else
          save((prev) => ({
            ...prev,
            [root]: {
              ...prev[root],
              items: [...(prev[root]?.items || []), newReply],
            },
          }));
      }
      if (!target || remove) {
        const delta = remove ? -1 : 1;
        change(delta);
        if (root)
          save((prev) => ({
            ...prev,
            "": {
              ...prev[""],
              items: prev[""].items
                .map((r) =>
                  r.id === root ? { ...r, children: r.children + delta } : r,
                )
                .filter((r) => r.body || r.children),
            },
          }));
      }
      if (target?.id === highlight?.id) focus(undefined);
      if (!remove || editing?.id === remove.id) reset();
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function list(root = ""): ReactNode {
    const page = pages[root];
    return (
      <div className={root ? "answers" : "discussion"}>
        {page?.items.map((r) => (
          <div key={r.id} className="remark">
            {r.body ? (
              <>
                <div className="byline">
                  <Avatar home={home} mine={r.mine} />
                  <b>
                    {r.mine ? home.me.display_name : home.partner.display_name}
                  </b>
                  <Time stamp={r.stamp} zone={home.zone} />
                  {r.version > 1 && <small>Edited</small>}
                </div>
                <p>{r.body}</p>
                <div className="postActions">
                  <ReactTo
                    post={post}
                    home={home}
                    reply={r.id}
                    initial={r.reactions}
                  />
                  {!root && (
                    <button
                      onClick={() => {
                        respond(r.id);
                        edit(undefined);
                        input.current?.focus();
                      }}
                    >
                      Reply
                    </button>
                  )}
                  {r.mine && (
                    <>
                      <button
                        onClick={() => {
                          edit(r);
                          respond(undefined);
                          set(r.body);
                          input.current?.focus();
                        }}
                      >
                        Edit
                      </button>
                      <button
                        disabled={busy}
                        onClick={() =>
                          confirm("Delete your comment?") && submit(r)
                        }
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </>
            ) : (
              <small>Comment deleted</small>
            )}
            {!!r.children && (
              <>
                <button
                  onClick={() => {
                    if (pages[r.id])
                      save((prev) =>
                        Object.fromEntries(
                          Object.entries(prev).filter(([k]) => k !== r.id),
                        ),
                      );
                    else load(r.id).catch(() => say("Try again."));
                  }}
                >
                  {pages[r.id]
                    ? "Hide replies"
                    : "View replies (" + r.children + ")"}
                </button>
                {pages[r.id] && list(r.id)}
              </>
            )}
          </div>
        ))}
        {page?.cursor && (
          <button
            onClick={() => load(root, true).catch(() => say("Try again."))}
          >
            Load more comments
          </button>
        )}
      </div>
    );
  }
  return (
    <dialog
      className="thread"
      ref={dialog}
      onClose={close}
      aria-label="Comments"
    >
      <header>
        <h2>Comments</h2>
        <button
          aria-label="Close comments"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
      </header>
      {highlight && (
        <div className="highlight">
          <b>Referenced {highlight.parent ? "reply" : "comment"}</b>
          <p>{highlight.body}</p>
        </div>
      )}
      {pages[""]?.items.length === 0 && <p>Leave the first thought.</p>}
      {list()}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {(editing || parent) && (
          <button type="button" onClick={reset}>
            {editing ? "Editing" : "Replying"} · Cancel
          </button>
        )}
        <div className="byline">
          <Avatar home={home} />
          <textarea
            ref={input}
            maxLength={2000}
            aria-label="Write a comment"
            placeholder="Write a comment…"
            value={body}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                if (body.trim()) submit();
              }
            }}
          />
          <button disabled={busy || !body.trim()} aria-label="Send comment">
            <Send />
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
    </dialog>
  );
}
