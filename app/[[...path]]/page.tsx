import { loadHome } from "@/lib/server";
import Dashboard from "@/components/dashboard";
import { localDate } from "@/lib/core";
import { notFound } from "next/navigation";
export const dynamic = "force-dynamic";
export default async function Page({
  params,
}: {
  params: Promise<{ path?: string[] }>;
}) {
  const home = await loadHome(),
    page = (await params).path?.join("/") ?? "home";
  if (
    ![
      "home",
      "timeline",
      "memories",
      "gifts",
      "letters",
      "bucket-list",
      "calendar",
      "playground",
      "notifications",
      "settings",
      "profile",
      "notes",
    ].includes(page) &&
    !/^memories\/(upload|albums(\/[a-f0-9-]{36})?)$/.test(page) &&
    !/^gifts\/(new|[a-f0-9-]{36}(\/edit)?)$/.test(page)
  )
    notFound();
  return (
    <Dashboard
      key={page}
      page={page}
      initial={home}
      time={localDate(new Date(), home.zone)}
    />
  );
}
