import { test, expect } from "vitest";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { handle } from "../hosting/edge";
const python = process.platform === "win32" ? "python.exe" : "python3";
function inspect(input: Buffer, count = 500) {
  const r = spawnSync(
    python,
    [
      "-I",
      "-S",
      "hosting/inspect_zip.py",
      "20971520",
      "83886080",
      "10485760",
      String(count),
      "12",
      "50",
    ],
    { input },
  );
  return JSON.parse(r.stdout.toString());
}
test("validate garden manifest against source and enforce archive limits", () => {
  const zip = readFileSync("fixtures/a-little-garden.zip");
  const m = inspect(zip);
  expect(m.error).toBeUndefined();
  expect(m.files).toHaveLength(3);
  for (const f of m.files)
    expect(f.sha256).toBe(
      createHash("sha256")
        .update(readFileSync("fixtures/garden/" + f.path))
        .digest("hex"),
    );
  expect(inspect(zip, 1).error).toBeTruthy();
  expect(inspect(zip.subarray(0, 100)).error).toBeTruthy();
  for (const name of [
    "../evil.js",
    "extra.php",
    "INDEX.html",
    "nested.zip",
    ".env",
  ]) {
    const data = spawnSync(python, [
      "-I",
      "-S",
      "-c",
      "import io,zipfile,sys;b=io.BytesIO();z=zipfile.ZipFile(b,'w');z.writestr('index.html','<h1>Hello</h1>');z.writestr(sys.argv[1],'x');z.close();sys.stdout.buffer.write(b.getvalue())",
      name,
    ]);
    expect(inspect(data.stdout).error).toBeTruthy();
  }
}, 20000);
test("asset policy confines scripts and reads to one session", async () => {
  const s = "a".repeat(64);
  const get = (path: string) =>
    handle(
      new Request("https://test.invalid/v/" + path),
      "https://app.invalid",
      {
        async exchange() {
          return null;
        },
        async read(_, s1, path) {
          return s1 === s && path === "index.html"
            ? { body: "", mime: "text/html" }
            : null;
        },
      },
    );
  const r = await get(s + "/index.html");
  expect(r.status).toBe(200);
  expect(r.headers.get("cache-control")).toContain("no-store");
  expect(r.headers.get("content-security-policy")).toContain(
    "sandbox allow-scripts;",
  );
  expect(r.headers.get("content-security-policy")).toContain(
    "connect-src https://test.invalid/v/" + s + "/;",
  );
  expect((await get("b".repeat(64) + "/index.html")).status).toBe(403);
});
