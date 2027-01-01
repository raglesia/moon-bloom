import { rootCertificates } from "node:tls";
import { expect, test, vi } from "vitest";
import { databaseTls } from "../lib/database-tls";

vi.mock("server-only", () => ({}));
const url =
  "postgresql://db.example.com/app?sslmode=verify-full&sslrootcert=local.crt";

test("inline CA replaces only the local path and enforces host verification", () => {
  const ca = rootCertificates[0];
  const config = databaseTls(url, ca);
  expect(config.connection).toBe(
    "postgresql://db.example.com/app?sslmode=verify-full",
  );
  expect(config.ssl).toEqual({
    ca: ca.trim(),
    rejectUnauthorized: true,
    servername: "db.example.com",
  });
});

test("local connections keep verify-full and invalid CA input fails closed", () => {
  expect(databaseTls(url)).toEqual({ connection: url, ssl: "verify-full" });
  expect(() => databaseTls(url, "invalid")).toThrow();
  expect(() =>
    databaseTls(url, rootCertificates[0] + "\n-----BEGIN PRIVATE KEY-----"),
  ).toThrow();
});
