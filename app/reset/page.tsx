import Login from "@/components/login";
export default async function Reset({
  searchParams,
}: {
  searchParams: Promise<{ token_hash?: string; code?: string }>;
}) {
  const { code, token_hash } = await searchParams;
  return <Login token={code ? `pkce:${code}` : (token_hash ?? "")} />;
}
