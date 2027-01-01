import { useState, useRef } from "react";
import {
  categories,
  themes,
  wallTime,
  utcTime,
  stamp,
  type Gift,
  type Details,
  type Command,
} from "@/lib/gifts";
import { checkWebsite } from "@/app/gift-actions";
import { WebsiteChoice, UploadWebsite, WebsitePreview } from "./website";
import { Art } from "./art";
import { Opening } from "./opening";
import { Button } from "../ui/button";
import { ExternalLink } from "lucide-react";
import type { Home } from "@/lib/core";
const steps = [
  "Gift details",
  "Website experience",
  "Gift wrapping",
  "Delivery",
  "Final review",
];
function Options({
  label,
  value,
  choose,
}: {
  label: string;
  value: number;
  choose: (i: number) => void;
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="swatches">
        {themes.map((t, i) => (
          <button
            key={t}
            type="button"
            aria-pressed={value === i}
            onClick={() => choose(i)}
          >
            <Art theme={i} box={label === "Wrapping theme"} />
            {t}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
export function Editor({
  home,
  g,
  send,
  busy,
}: {
  home: Home;
  g?: Gift;
  send: (c: Command) => Promise<boolean>;
  busy: boolean;
}) {
  const [step, go] = useState(0),
    [preview, show] = useState(false),
    [error, warn] = useState(""),
    [checking, check] = useState(false);
  const [id] = useState(() => g?.id ?? crypto.randomUUID());
  const [form, set] = useState<Details>(
    g ?? {
      title: "",
      category: "Just Because",
      description: "",
      message: "",
      url: "",
      cover: 0,
      theme: 0,
      occasion: null,
      draft: false,
      hidden: false,
      unlock_at: null,
    },
  );
  const [upload, choose] = useState(!!g?.version),
    [viewer, view] = useState(false);
  const [mode, select] = useState(
    g?.state === "scheduled"
      ? "Schedule for Later"
      : g?.draft
        ? "Save as Draft"
        : "Send Immediately",
  );
  const [local, time] = useState(
    g?.state === "scheduled" ? wallTime(g.unlock_at, home.zone) : "",
  );
  const [safe, approve] = useState(""),
    heading = useRef<HTMLHeadingElement>(null);
  const update = (patch: Partial<Details>) => set({ ...form, ...patch });
  const scheduled = mode === "Schedule for Later",
    draft = mode === "Save as Draft",
    instant = scheduled ? utcTime(local, home.zone) : null;
  function move(n: number) {
    warn("");
    go(n);
    requestAnimationFrame(() => {
      heading.current?.focus();
      heading.current?.scrollIntoView({ block: "start" });
    });
  }
  async function validate() {
    check(true);
    warn("");
    try {
      const result = await checkWebsite(form.url);
      if (result) {
        approve(result);
        return true;
      }
      warn(
        "Use an approved HTTPS hostname without credentials or custom ports.",
      );
    } catch {
      warn("Could not check this destination. Please retry.");
    } finally {
      check(false);
    }
    return false;
  }
  async function next() {
    if (!form.title.trim()) return warn("Add a title before continuing.");
    if (step === 1 && upload && !form.version)
      return warn("Upload and select a ready website first.");
    if (step === 1 && !upload && form.url && !(await validate())) return;
    if (step === 3) {
      if (!draft && (!form.message.trim() || (!safe && !form.version)))
        return warn(
          "To publish, add a personal message in step 1 and an approved website in step 2.",
        );
      if (scheduled && !instant)
        return warn("Choose a valid, unambiguous local time.");
    }
    if (step < 4) return move(step + 1);
    const confirmReplacement =
      g?.state === "available" && g.version !== form.version;
    if (
      confirmReplacement &&
      !confirm(
        "Replace this delivered website? Existing website sessions will expire.",
      )
    )
      return;
    await send({
      confirmReplacement,
      op: g ? "edit" : "create",
      id,
      data: { ...form, url: upload ? "" : safe, draft, unlock_at: instant },
    });
  }
  return (
    <form
      className="panel studioForm"
      onSubmit={(e) => {
        e.preventDefault();
        void next();
      }}
    >
      <small>
        {g ? "Edit gift" : "Create Gift"} · Step {step + 1} of 5 · For{" "}
        {home.partner.display_name}
      </small>
      <h2 ref={heading} tabIndex={-1}>
        {steps[step]}
      </h2>
      <progress value={step + 1} max={5} aria-label="Gift creation progress" />
      {step === 0 ? (
        <>
          <label>
            Gift title
            <input
              required
              maxLength={90}
              value={form.title}
              onChange={(e) => update({ title: e.target.value })}
              placeholder="A chapter just for you"
            />
          </label>
          <label>
            Short description
            <input
              maxLength={240}
              value={form.description}
              onChange={(e) => update({ description: e.target.value })}
            />
          </label>
          <div className="paired">
            <label>
              Category
              <select
                value={form.category}
                onChange={(e) =>
                  update({ category: e.target.value as Details["category"] })
                }
              >
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label>
              Occasion date (optional)
              <input
                type="date"
                value={form.occasion ?? ""}
                onChange={(e) => update({ occasion: e.target.value || null })}
              />
            </label>
          </div>
          <label>
            Personal message
            <textarea
              maxLength={2000}
              value={form.message}
              onChange={(e) => update({ message: e.target.value })}
              placeholder="What made you think of them?"
            />
          </label>
          <Options
            label="Gift cover"
            value={form.cover}
            choose={(cover) => update({ cover })}
          />
        </>
      ) : step === 1 ? (
        <>
          <WebsiteChoice
            enabled={!!home.demo && !checking}
            upload={upload}
            choose={(b) => {
              if (b === upload || checking) return;
              choose(b);
              approve("");
              update({ version: undefined, url: "" });
              warn("");
            }}
          />
          {upload ? (
            <UploadWebsite
              gift={id}
              selected={form.version}
              select={(version) => update({ version })}
              working={check}
            />
          ) : (
            <>
              <label>
                Website URL
                <input
                  type="url"
                  value={form.url}
                  maxLength={2048}
                  placeholder={
                    home.demo
                      ? "https://example.com/"
                      : "https://your-site.vercel.app/"
                  }
                  onChange={(e) => {
                    approve("");
                    update({ url: e.target.value });
                  }}
                  disabled={checking}
                />
              </label>
              <p>
                Only approved HTTPS sites can open. Public websites remain
                accessible by direct URL before delivery. The external host can
                see visits. Never paste private links or tokens.
              </p>
              <small>
                {home.demo ? "Preview allows example.com only. " : ""}Leave
                blank for an unfinished draft.
              </small>
              {safe ? (
                <a href={safe} target="_blank" rel="noopener noreferrer">
                  Preview {new URL(safe).hostname} in new tab <ExternalLink />
                </a>
              ) : (
                <Button
                  type="button"
                  variant="ghost"
                  disabled={checking || !form.url}
                  onClick={() => void validate()}
                >
                  Check website
                </Button>
              )}
            </>
          )}
        </>
      ) : step === 2 ? (
        <>
          <Options
            label="Wrapping theme"
            value={form.theme}
            choose={(theme) => update({ theme })}
          />
          <Button type="button" variant="ghost" onClick={() => show(true)}>
            Preview wrapping
          </Button>
        </>
      ) : step === 3 ? (
        <>
          {g?.state === "available" ? (
            <p>Already delivered. Saving keeps this gift available.</p>
          ) : (
            <label>
              Delivery method
              <select value={mode} onChange={(e) => select(e.target.value)}>
                {[
                  "Send Immediately",
                  "Schedule for Later",
                  "Save as Draft",
                ].map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          )}
          {scheduled && (
            <>
              <label>
                Unlock date and time · {home.zone}
                <input
                  type="datetime-local"
                  required
                  value={local}
                  onChange={(e) => time(e.target.value)}
                />
              </label>
              <label>
                Before unlocking
                <select
                  value={form.hidden ? "hidden" : "wrapped"}
                  onChange={(e) =>
                    update({ hidden: e.target.value === "hidden" })
                  }
                >
                  <option value="wrapped">Wrapped Surprise</option>
                  <option value="hidden">Completely Hidden</option>
                </select>
              </label>
              <p>
                {form.hidden
                  ? "Nothing appears until delivery."
                  : "Only a wrapped present and countdown will appear."}
              </p>
            </>
          )}
        </>
      ) : (
        <>
          <Art theme={form.theme} box />
          <h2>{form.title}</h2>
          <p>
            {form.category} · {form.occasion || "No occasion date"}
          </p>
          <p>{form.description}</p>
          <p className="personal">{form.message}</p>
          {form.version ? (
            <Button type="button" onClick={() => view(true)}>
              Preview website
            </Button>
          ) : (
            <b>{safe ? new URL(safe).hostname : "No website yet"}</b>
          )}
          {viewer && form.version && (
            <WebsitePreview
              gift={id}
              version={form.version}
              close={() => view(false)}
            />
          )}
          <p>
            Cover · {themes[form.cover]}
            <br />
            Wrapping · {themes[form.theme]}
          </p>
          <strong>
            {g?.state === "available" ? "Already delivered" : mode}
          </strong>
          {instant && (
            <p>
              {stamp(instant, home.zone)} · {home.zone} ·{" "}
              {form.hidden ? "Completely Hidden" : "Wrapped Surprise"}
            </p>
          )}
          <Button type="button" variant="ghost" onClick={() => show(true)}>
            Preview wrapping
          </Button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <header>
        {step > 0 && (
          <button
            disabled={busy || checking}
            type="button"
            onClick={() => move(step - 1)}
          >
            Back
          </button>
        )}
        <Button disabled={busy || checking}>
          {busy
            ? "Saving…"
            : checking
              ? "Checking…"
              : step === 4
                ? g?.state === "available"
                  ? "Save changes"
                  : mode
                : step === 3
                  ? "Review gift"
                  : "Continue"}
        </Button>
      </header>
      {viewer && step !== 4 && form.version && (
        <WebsitePreview
          gift={id}
          version={form.version}
          close={() => view(false)}
        />
      )}
      {preview && (
        <Opening
          gift={{ ...form, id: undefined }}
          sender={home.me.display_name}
          onClose={() => show(false)}
          website={safe}
          previewSite={
            form.version
              ? () => {
                  show(false);
                  view(true);
                }
              : undefined
          }
        />
      )}
    </form>
  );
}
