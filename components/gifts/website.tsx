"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArrowLeft,
  CloudUpload,
  Globe2,
  Maximize2,
  Minimize2,
  RotateCcw,
  Tablet,
  Monitor,
  Smartphone,
  X,
  Trash2,
} from "lucide-react";
import { Button } from "../ui/button";
import type { Report, Version } from "@/lib/website";
import { Art } from "./art";
const endpoint = "/api/gift-sites";
async function request<T>(
  op: string,
  gift?: string,
  version?: string,
): Promise<T> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ op, gift, version }),
  });
  if (!res.ok) throw Error();
  return res.json();
}
function size(bytes: number) {
  return bytes >= 1048576
    ? (bytes / 1048576).toFixed(1) + " MiB"
    : Math.ceil(bytes / 1024) + " KiB";
}
export function WebsiteUsage() {
  const [data, set] = useState<Report>();
  useEffect(() => {
    request<Report>("usage")
      .then(set)
      .catch(() => {});
  }, []);
  return (
    <section>
      <h2>Interactive gifts</h2>
      {data ? (
        <>
          <progress
            aria-label="Approved website storage"
            value={data.used}
            max={data.quota}
          />
          <p>
            {size(data.used)} approved · {size(data.previous)} inactive ·{" "}
            {size(data.pending)} pending
          </p>
          <p>
            Archives discarded after processing ·{" "}
            {size(data.quota - data.used - data.pending)} available
          </p>
        </>
      ) : (
        <p>Checking website storage…</p>
      )}
    </section>
  );
}
export function Experience({
  gift,
  version,
  close,
}: {
  gift: string;
  version?: string;
  close?: () => void;
}) {
  const [url, set] = useState(""),
    [error, fail] = useState(false),
    [reload, restart] = useState(0),
    [width, resize] = useState(0),
    [full, toggle] = useState(false),
    [loaded, ready] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let active = true;
    const update = () => toggle(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    request<{ url: string }>("launch", gift, version)
      .then((r) => {
        if (
          active &&
          /^http:\/\/[a-f0-9]{32}\.localhost:3195\/start#[a-f0-9]{64}$/.test(
            r.url,
          )
        )
          set(r.url);
        else if (active) fail(true);
      })
      .catch(() => {
        if (active) fail(true);
      });
    const timeout = setTimeout(() => fail(true), 300000);
    return () => {
      active = false;
      clearTimeout(timeout);
      document.removeEventListener("fullscreenchange", update);
    };
  }, [gift, version, reload]);
  function again() {
    set("");
    ready(false);
    fail(false);
    restart((r) => r + 1);
  }
  return (
    <div className="experience" ref={root}>
      <div className="siteToolbar">
        {close ? (
          <button type="button" onClick={close}>
            <X /> Close preview
          </button>
        ) : (
          <Link href={"/gifts/" + gift}>
            <ArrowLeft /> Back to Gift
          </Link>
        )}
        {version &&
          (
            [
              [0, "Desktop", Monitor],
              [768, "Tablet", Tablet],
              [390, "Mobile", Smartphone],
            ] as const
          ).map(([w, label, Icon]) => (
            <button
              key={String(label)}
              type="button"
              aria-label={String(label)}
              title={String(label)}
              aria-pressed={width === w}
              onClick={() => resize(Number(w))}
            >
              <Icon />
            </button>
          ))}
        <button
          type="button"
          onClick={again}
          aria-label="Restart Website"
          title="Restart Website"
        >
          <RotateCcw />
        </button>
        <button
          type="button"
          aria-label={full ? "Exit Fullscreen" : "Enter Fullscreen"}
          onClick={() => {
            if (full) void document.exitFullscreen();
            else root.current?.requestFullscreen?.().catch(() => toggle(false));
          }}
        >
          {full ? <Minimize2 /> : <Maximize2 />}
        </button>
      </div>
      <small>Private website · Never enter your password inside a gift.</small>
      {error ? (
        <div role="alert">
          Unavailable or expired.{" "}
          <button type="button" onClick={again}>
            Retry loading
          </button>
        </div>
      ) : (
        <>
          {!loaded && <p role="status">Opening your surprise…</p>}
          {url && (
            <iframe
              key={url}
              title="Interactive gift"
              style={{ maxWidth: width || "100%" }}
              sandbox="allow-scripts"
              referrerPolicy="no-referrer"
              allow="camera 'none'; microphone 'none'; geolocation 'none'; clipboard-read 'none'; clipboard-write 'none'; payment 'none'; fullscreen 'none'"
              src={url}
              onLoad={() => ready(true)}
            />
          )}
        </>
      )}
    </div>
  );
}
export function WebsiteChoice({
  upload,
  choose,
  enabled,
}: {
  upload: boolean;
  choose: (b: boolean) => void;
  enabled: boolean;
}) {
  return (
    <div>
      <h3>Choose how your surprise comes to life.</h3>
      <div className="siteChoices">
        {[false, true].map((b) => (
          <button
            key={String(b)}
            type="button"
            disabled={b && !enabled}
            aria-pressed={upload === b}
            onClick={() => choose(b)}
          >
            <Art theme={b ? 0 : 1} box={b} />
            <strong>
              {b ? (
                <>
                  <Archive /> Upload Website
                </>
              ) : (
                <>
                  <Globe2 /> External Website
                </>
              )}
            </strong>
            <small>
              {b
                ? enabled
                  ? "Upload a little world you made just for them."
                  : "Private hosting is not enabled here."
                : "Share a website you’ve already published."}
            </small>
          </button>
        ))}
      </div>
    </div>
  );
}
export function WebsitePreview({
  gift,
  version,
  close,
}: {
  gift: string;
  version: string;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="siteDialog"
      ref={ref}
      aria-label="Website preview"
      onCancel={close}
    >
      <Experience gift={gift} version={version} close={close} />
    </dialog>
  );
}
export function UploadWebsite({
  gift,
  selected,
  select,
  working,
}: {
  gift: string;
  selected?: string;
  select: (v?: string) => void;
  working: (v: boolean) => void;
}) {
  const [report, set] = useState<Report>(),
    [file, pick] = useState<File>(),
    [notes, note] = useState(""),
    [status, say] = useState("Waiting for upload"),
    [error, warn] = useState(""),
    [percent, progress] = useState(0),
    [show, view] = useState<string>(),
    [busy, wait] = useState(false);
  const xhr = useRef<XMLHttpRequest | null>(null),
    id = useRef(""),
    input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    request<Report>("versions", gift)
      .then(set)
      .catch(() => warn("Could not load versions."));
    return () => xhr.current?.abort();
  }, [gift]);
  function upload(f?: File, retry = false) {
    if (!f || xhr.current || !report) return;
    pick(f);
    warn("");
    progress(0);
    if (
      !f.name.toLowerCase().endsWith(".zip") ||
      !f.size ||
      f.size > report.max
    ) {
      say("Failed");
      warn("Choose a ZIP up to " + size(report.max) + ".");
      return;
    }
    if (!retry) id.current = crypto.randomUUID();
    const r = (xhr.current = new XMLHttpRequest());
    r.open("POST", endpoint);
    r.setRequestHeader("Content-Type", "application/zip");
    for (const [k, v] of Object.entries({
      gift,
      version: id.current,
      filename: f.name,
      notes,
    }))
      r.setRequestHeader("X-" + k, encodeURIComponent(v));
    say("Uploading");
    working(true);
    wait(true);
    r.upload.onprogress = (e) => {
      if (e.lengthComputable) progress(Math.round((100 * e.loaded) / e.total));
    };

    r.upload.onload = () => say("Validating · Processing · Building manifest");
    function finish() {
      xhr.current = null;
      working(false);
      wait(false);
    }
    r.onabort = () => {
      finish();
      say("Cancelled");
    };
    r.onerror = r.ontimeout = () => {
      finish();
      say("Failed");
      warn("Upload interrupted. Retry this file.");
    };
    r.timeout = 60000;
    r.responseType = "json";
    r.onload = () => {
      finish();
      if (r.status !== 200) {
        say("Failed");
        warn(r.response?.error || "Check the file and retry.");
        return;
      }
      set(r.response);
      select(id.current);
      say("Ready for preview");
      note("");
    };
    r.send(f);
  }
  async function discard(v: Version) {
    if (!confirm("Delete this unused version?")) return;
    try {
      set(await request<Report>("remove", gift, v.id));
      if (selected === v.id) select(undefined);
      say("Waiting for upload");
      warn("");
    } catch {
      warn("Could not delete version. Refresh and retry.");
    }
  }
  return (
    <section className="zipZone">
      <label>
        Version notes (optional)
        <input
          maxLength={160}
          disabled={busy}
          value={notes}
          onChange={(e) => note(e.target.value)}
        />
      </label>
      <input
        hidden
        ref={input}
        aria-label="Website ZIP"
        type="file"
        accept=".zip,application/zip"
        onChange={(e) => {
          upload(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        className="zipDrop"
        disabled={!report || busy}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          upload(e.dataTransfer.files[0]);
        }}
        onClick={() => input.current?.click()}
      >
        <CloudUpload />
        <strong>Drop a ZIP or browse files</strong>
        <span>
          Finished static build · index.html at the root ·{" "}
          {size(report?.max ?? 20971520)} max
        </span>
      </button>
      <p role="status">
        {status}
        {file && " · " + file.name + " · " + size(file.size)}
      </p>
      {busy && (
        <>
          <progress aria-label="Upload progress" value={percent} max={100} />
          <button type="button" onClick={() => xhr.current?.abort()}>
            Cancel upload
          </button>
        </>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          {file && (
            <button type="button" onClick={() => upload(file, true)}>
              Retry upload
            </button>
          )}
        </p>
      )}
      {report?.versions.map((v) => (
        <div
          className="siteVersion"
          data-selected={v.id === selected}
          key={v.id}
        >
          <strong>{v.title || v.filename}</strong>
          <small>
            Version {v.number} · {new Date(v.created).toLocaleString()} ·{" "}
            {v.active
              ? "Active"
              : v.id === selected
                ? "Selected for saving"
                : "Ready for preview"}
          </small>
          <p>{v.notes}</p>
          <p>
            index.html · {v.count} files · {size(v.size)} expanded
          </p>
          <p>
            {v.images} images · {v.scripts} scripts · {v.styles} stylesheets
          </p>
          {v.warnings.map((w) => (
            <p key={w}>{w}</p>
          ))}
          <div className="siteToolbar">
            <Button type="button" onClick={() => view(v.id)}>
              Preview website
            </Button>
            {v.id !== selected && (
              <button type="button" onClick={() => select(v.id)}>
                Use version {v.number}
              </button>
            )}
            {!v.active && (
              <button disabled={busy} type="button" onClick={() => discard(v)}>
                <Trash2 /> Delete
              </button>
            )}
          </div>
        </div>
      ))}
      <small>
        Save the gift to activate a version. Unattached uploads expire in one
        hour. Keep up to {report?.limit ?? 3} versions.
      </small>
      {show && (
        <WebsitePreview
          gift={gift}
          version={show}
          close={() => view(undefined)}
        />
      )}
    </section>
  );
}
