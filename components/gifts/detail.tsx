import { Face, GiftCover, Picture } from "../media-tools";
import { useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  Heart,
  Smile,
  HeartHandshake,
  PartyPopper,
  HeartPulse,
} from "lucide-react";
import type { Home } from "@/lib/core";
import { stamp, reactions, type Gift, type Command } from "@/lib/gifts";
import { Art } from "./art";
import { Opening } from "./opening";
import { Button } from "../ui/button";
export function Detail({
  home,
  g,
  send,
  busy,
}: {
  home: Home;
  g: Gift;
  send: (cmd: Command) => Promise<boolean>;
  busy: boolean;
}) {
  const mine = g.author_id === home.me.id,
    live = g.state === "available";
  const [open, show] = useState(!mine && !g.opened),
    [text, set] = useState(""),
    [editing, edit] = useState("");
  const name = (id: string) =>
    id === home.me.id ? home.me.display_name : home.partner.display_name;
  const site = g.url ? "/visit/" + g.id : undefined;
  const submit = (op: Command["op"], value?: string, comment?: string) =>
    send({ id: g.id, op, value, comment });
  const clear = () => {
    edit("");
    set("");
  };
  return (
    <div className="detail">
      {open && (
        <Opening
          gift={g}
          sender={name(g.author_id)}
          website={site}
          onClose={() => show(false)}
          onOpen={mine ? undefined : () => submit("open")}
        />
      )}
      <section className="keepsake">
        <GiftCover id={g.id}>
          <Art theme={g.cover} />
        </GiftCover>
        {mine && <Picture gift={g.id} />}
        <Face mine={mine} />
        <small>
          {g.category} · From {name(g.author_id)} ·{" "}
          {g.occasion || stamp(g.unlock_at, home.zone)}
        </small>
        <h1>{g.title}</h1>
        <p>{g.description}</p>
        {g.opened && (
          <small>
            First opened by {name(g.recipient_id)} ·{" "}
            {stamp(g.opened, home.zone)} ({home.zone})
          </small>
        )}
        {(mine || g.opened) && (
          <>
            <p className="personal">{g.message}</p>
            {g.version && (
              <Button asChild>
                <Link href={"/gifts/" + g.id + "/experience"}>
                  {mine ? "Preview website" : "Open Website"}
                </Link>
              </Button>
            )}
            {site && (
              <>
                <Button asChild>
                  <a target="_blank" rel="noopener noreferrer" href={site}>
                    Open Website <ExternalLink />
                  </a>
                </Button>
                <small>
                  {new URL(g.url).hostname} · External site opens in a new tab
                </small>
              </>
            )}
          </>
        )}
        <div className="tools">
          <button onClick={() => show(true)}>
            {mine
              ? "Preview wrapping"
              : g.opened
                ? "Replay Animation"
                : "Open Gift"}
          </button>
          {mine && (
            <>
              <Link href={"/gifts/" + g.id + "/edit"}>Edit gift</Link>
              <button
                disabled={busy}
                onClick={() => {
                  if (
                    confirm(
                      "Permanently delete this gift and its conversation?",
                    )
                  )
                    void submit("delete");
                }}
              >
                Delete gift
              </button>
            </>
          )}
        </div>
      </section>
      {live && (
        <section className="conversation">
          <h2>Little reactions</h2>
          <div className="tools">
            {reactions.map((r, i) => {
              const Icon = [
                  Heart,
                  HeartPulse,
                  Smile,
                  HeartHandshake,
                  PartyPopper,
                ][i],
                selected = g.reactions[home.me.id] === r;
              return (
                <button
                  key={r}
                  disabled={busy}
                  aria-pressed={selected}
                  onClick={() => void submit("react", selected ? "" : r)}
                >
                  <Icon />
                  {r}
                </button>
              );
            })}
          </div>
          {Object.entries(g.reactions).map(([id, r]) => (
            <small key={id}>
              {name(id)} · {r}
            </small>
          ))}
          <h2>Comments</h2>
          {!g.comments.length && <p>Start a conversation about this gift.</p>}
          {g.comments.map((c) => (
            <article key={c.id}>
              <small>
                {name(c.user_id)} · {stamp(c.created_at, home.zone)}
              </small>
              <p>{c.body}</p>
              {home.me.id === c.user_id && (
                <div className="tools">
                  <button
                    disabled={busy}
                    onClick={() => {
                      edit(c.id);
                      set(c.body);
                      document.getElementById("comment")?.focus();
                    }}
                  >
                    Edit comment
                  </button>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      if (
                        confirm("Delete this comment?") &&
                        (await submit("erase", "", c.id)) &&
                        editing === c.id
                      )
                        clear();
                    }}
                  >
                    Delete comment
                  </button>
                </div>
              )}
            </article>
          ))}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await submit(
                  editing ? "revise" : "comment",
                  text,
                  editing || undefined,
                )
              )
                clear();
            }}
          >
            <label>
              {editing ? "Update your comment" : "Your comment"}
              <textarea
                id="comment"
                maxLength={500}
                required
                value={text}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <div className="tools">
              <Button disabled={busy || !text.trim()}>
                {editing ? "Save comment" : "Add comment"}
              </Button>
              {editing && (
                <button type="button" onClick={clear}>
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
