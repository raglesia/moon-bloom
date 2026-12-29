import Login from "@/components/login";
import { preview } from "@/lib/core";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ denied?: string; changed?: string }>;
}) {
  const q = await searchParams;
  return (
    <Login
      demo={preview()}
      notice={
        q.denied
          ? "This account cannot access this home."
          : q.changed
            ? "Password changed. Sign in again."
            : ""
      }
    />
  );
}
