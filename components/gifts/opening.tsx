import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { X, ExternalLink, RotateCcw } from "lucide-react";
import Link from "next/link";
import { GiftCover } from "../media-tools";
import { Art } from "./art";
import { Button } from "../ui/button";
import type { Details } from "@/lib/gifts";
export function Opening({
  gift,
  sender,
  onOpen,
  onClose,
  website,
  previewSite,
}: {
  gift: Details & { id?: string };
  sender: string;
  onOpen?: () => Promise<boolean>;
  onClose: () => void;
  website?: string;
  previewSite?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [stage, set] = useState<
    "wrapped" | "saving" | "playing" | "revealed" | "error"
  >("wrapped");
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  useEffect(() => {
    if (stage === "playing") {
      const timer = setTimeout(() => set("revealed"), 1550);
      return () => clearTimeout(timer);
    }
  }, [stage]);
  const play = () => set(reduced ? "revealed" : "playing");
  return (
    <dialog
      ref={ref}
      className="opening"
      aria-label="Gift opening"
      onCancel={onClose}
    >
      <button
        type="button"
        className="closeGift"
        aria-label="Close gift"
        onClick={onClose}
      >
        <X />
      </button>
      <div className="reveal" aria-live="polite">
        <small>
          {onOpen ? "From " + sender : "Wrapping preview · " + sender}
        </small>
        {stage === "revealed" && gift.id ? (
          <GiftCover id={gift.id}>
            <Art theme={gift.cover} />
          </GiftCover>
        ) : (
          <Art
            theme={stage === "revealed" ? gift.cover : gift.theme}
            box={stage !== "revealed"}
            animate={stage === "playing"}
          />
        )}
        {stage === "revealed" ? (
          <>
            <h2>{gift.title}</h2>
            <p className="personal">{gift.message}</p>
            {previewSite && (
              <Button type="button" onClick={previewSite}>
                Open Website
              </Button>
            )}
            {gift.version && gift.id && (
              <Button asChild>
                <Link href={"/gifts/" + gift.id + "/experience"}>
                  Open Website
                </Link>
              </Button>
            )}
            {website && (
              <Button asChild>
                <a target="_blank" rel="noopener noreferrer" href={website}>
                  Open Website <ExternalLink />
                </a>
              </Button>
            )}
            {website && (
              <small>
                {new URL(gift.url).hostname} · External site opens in a new tab
              </small>
            )}
            <button type="button" onClick={play}>
              <RotateCcw /> Replay Animation
            </button>
          </>
        ) : stage === "playing" ? (
          <Button type="button" onClick={() => set("revealed")}>
            Skip Animation
          </Button>
        ) : (
          <>
            <h2>Something special is waiting for you.</h2>
            {stage === "error" && (
              <p role="alert">Unable to open. Please retry.</p>
            )}
            <Button
              type="button"
              disabled={stage === "saving"}
              onClick={async () => {
                set("saving");
                if (!onOpen || (await onOpen())) play();
                else set("error");
              }}
            >
              {stage === "saving" ? "Opening…" : "Unwrap Gift"}
            </Button>
          </>
        )}
      </div>
    </dialog>
  );
}
