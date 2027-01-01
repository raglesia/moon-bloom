import "server-only";
import { X509Certificate } from "node:crypto";

export function databaseTls(connection: string, pem?: string) {
  if (!pem) return { connection, ssl: "verify-full" as const };

  const ca = pem.trim();
  if (
    !/^-----BEGIN CERTIFICATE-----[A-Za-z0-9+/=\s]+-----END CERTIFICATE-----$/.test(
      ca,
    ) ||
    !new X509Certificate(ca).ca
  )
    throw new Error("Invalid database CA certificate.");

  // postgres.js reads sslrootcert from disk before applying TLS options.
  const url = new URL(connection);
  url.searchParams.delete("sslrootcert");
  return {
    connection: url.href,
    ssl: { ca, rejectUnauthorized: true as const, servername: url.hostname },
  };
}
