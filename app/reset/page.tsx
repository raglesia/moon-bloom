import Login from "@/components/login";
export default async function Reset({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string }>;
}) {
  return <Login token={(await searchParams).token_hash ?? ""} />;
}
