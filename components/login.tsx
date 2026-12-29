"use client";
import Link from "next/link";
import { useState, useActionState } from "react";
import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  Heart,
} from "lucide-react";
import { authenticate, enterDemo } from "@/app/actions";
import Brand from "./brand";
import { Button } from "./ui/button";
export default function Login({
  demo,
  notice,
  token,
}: {
  demo?: boolean;
  notice?: string;
  token?: string;
}) {
  const [forgot, set] = useState(false);
  const mode = token !== undefined ? "reset" : forgot ? "forgot" : "login";
  return (
    <main className="login">
      <section className="scene">
        <p>
          Every moment with you
          <br />
          is another page worth keeping.
        </p>
      </section>
      <section className="welcome">
        <div>
          <Brand />
          <h1>
            {forgot
              ? "Forgot your password?"
              : token !== undefined
                ? "Choose a new password"
                : "Welcome home, love."}
          </h1>
          <p>
            {forgot
              ? "Enter your email to request a reset link."
              : token !== undefined
                ? "Use at least 12 characters."
                : "A little corner of the world that's only ours."}
          </p>
          <Fields
            key={mode}
            mode={mode}
            token={token}
            notice={notice}
            toggle={() => set(!forgot)}
          />
          {demo && mode === "login" && (
            <form action={enterDemo}>
              <Button variant="ghost" className="w-full mt-2">
                Explore fictional preview
              </Button>
            </form>
          )}
          <div className="divider">
            <Heart size={16} fill="currentColor" />
          </div>
        </div>
      </section>
    </main>
  );
}
function Fields({
  mode,
  token,
  notice,
  toggle,
}: {
  mode: string;
  token?: string;
  notice?: string;
  toggle: () => void;
}) {
  const [message, submit, pending] = useActionState(authenticate, ""),
    [visible, show] = useState(false);
  return (
    <form action={submit} className="fields">
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="token" value={token ?? ""} />
      {mode !== "reset" && (
        <div>
          <label htmlFor="email">Email address</label>
          <div className="field">
            <Mail />
            <input
              id="email"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
            />
          </div>
        </div>
      )}
      {mode !== "forgot" && (
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="password">Password</label>
            {mode === "login" && (
              <button type="button" onClick={toggle}>
                Forgot password?
              </button>
            )}
          </div>
          <div className="field">
            <LockKeyhole />
            <input
              id="password"
              name="password"
              type={visible ? "text" : "password"}
              autoComplete={
                mode === "reset" ? "new-password" : "current-password"
              }
              minLength={mode === "reset" ? 12 : 1}
              maxLength={128}
              placeholder="Enter your password"
              required
            />
            <button
              type="button"
              aria-label={visible ? "Hide password" : "Show password"}
              onClick={() => show(!visible)}
            >
              {visible ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </div>
      )}
      {(message || notice) && <p role="status">{message || notice}</p>}
      <Button disabled={pending}>
        {pending
          ? "Please wait…"
          : mode === "reset"
            ? "Update password"
            : mode === "forgot"
              ? "Send reset link"
              : "Sign in"}
        <ArrowRight size={18} />
      </Button>
      {mode === "forgot" && (
        <button type="button" onClick={toggle}>
          Back to sign in
        </button>
      )}
      {mode === "reset" && <Link href="/login">Back to sign in</Link>}
    </form>
  );
}
