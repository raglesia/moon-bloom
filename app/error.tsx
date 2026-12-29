"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="p-8">
      <h1>We couldn’t open this page.</h1>
      <button onClick={reset}>Try again</button>{" "}
      <Link href="/login">Back to sign in</Link>
    </main>
  );
}
