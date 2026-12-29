"use client";
import Link from "next/link";
import { useRef } from "react";
import {
  House,
  Images,
  Gift,
  Mail,
  CalendarDays,
  Gamepad2,
  ListChecks,
  Bell,
  Settings,
  UserRound,
  LogOut,
  Plus,
  Ellipsis,
  History,
  X,
  NotebookPen,
} from "lucide-react";
import { logout } from "@/app/actions";
import Brand from "./brand";
export const routes = {
  home: House,
  timeline: History,
  memories: Images,
  gifts: Gift,
  letters: Mail,
  "bucket-list": ListChecks,
  calendar: CalendarDays,
  playground: Gamepad2,
  notifications: Bell,
  settings: Settings,
  profile: UserRound,
  notes: NotebookPen,
};
export const title = (key: string) =>
  key === "notes"
    ? "Little Love Notes"
    : key
        .split("-")
        .map((x) => x[0].toUpperCase() + x.slice(1))
        .join(" ");
export function Navigation({
  page,
  create,
  demo,
}: {
  page: string;
  create: () => void;
  demo: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const links = Object.entries(routes).map(([key, Icon]) => (
    <Link
      key={key}
      href={key === "home" ? "/" : "/" + key}
      aria-current={page === key ? "page" : undefined}
    >
      <Icon />
      {title(key)}
    </Link>
  ));
  const exit = (
    <form
      action={logout}
      onSubmit={() => {
        if (demo) sessionStorage.removeItem("fiction");
      }}
    >
      <button>
        <LogOut />
        Sign out
      </button>
    </form>
  );
  return (
    <>
      <aside>
        <Brand />
        <nav>{links.slice(0, 8)}</nav>
        <nav>
          {links.slice(8, 11)}
          {exit}
        </nav>
      </aside>
      <nav className="bottom">
        {links[0]}
        {links[1]}
        <button onClick={create}>
          <Plus />
          Create
        </button>
        {links[2]}
        <button onClick={() => ref.current?.showModal()}>
          <Ellipsis />
          More
        </button>
      </nav>
      <dialog ref={ref} aria-label="More">
        <header>
          <Brand />
          <button aria-label="Close" onClick={() => ref.current?.close()}>
            <X />
          </button>
        </header>
        <nav onClick={() => ref.current?.close()}>
          {links.slice(3)}
          {exit}
        </nav>
      </dialog>
    </>
  );
}
