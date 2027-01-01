import { createHash } from "node:crypto";
import {
  GetObjectCommand,
  PutObjectCommand,
  HeadObjectCommand,
  type S3Client,
} from "@aws-sdk/client-s3";
import { z } from "zod";
type Store = { client: S3Client; bucket: string };
type Processor = (
  bytes: Buffer,
  signal: AbortSignal,
) => Promise<{
  files: Map<string, { mime: string; body: Uint8Array }>;
  size: number;
}>;
// Trusted coordinator receives only a reserved ID and an isolated validator adapter.
export async function stage(
  reservation: string,
  quarantine: Store,
  published: Store,
  validate: Processor,
  signal: AbortSignal,
) {
  const id = z.uuid().parse(reservation);
  if (quarantine.bucket === published.bucket)
    throw Error("Separate storage required");
  const archive = await quarantine.client.send(
    new GetObjectCommand({ Bucket: quarantine.bucket, Key: "incoming/" + id }),
    { abortSignal: signal },
  );
  if (
    !archive.Body ||
    !archive.ContentLength ||
    archive.ContentLength > 20971520
  )
    throw Error("Archive unavailable");
  const site = await validate(
    Buffer.from(await archive.Body.transformToByteArray()),
    signal,
  );
  if (
    !site.files.has("index.html") ||
    site.files.size > 500 ||
    site.size > 83886080
  )
    throw Error("Invalid manifest");
  const manifest = [];
  for (const [path, { mime, body }] of site.files) {
    const digest = createHash("sha256").update(body).digest("hex");
    const target = {
      Bucket: published.bucket,
      Key: "approved/" + id + "/" + digest,
    };
    try {
      await published.client.send(
        new PutObjectCommand({
          ...target,
          Body: body,
          IfNoneMatch: "*",
          ContentType: "application/octet-stream",
          CacheControl: "private, no-store",
        }),
        { abortSignal: signal },
      );
    } catch (error) {
      if (
        (error as { $metadata?: { httpStatusCode: number } }).$metadata
          ?.httpStatusCode !== 412
      )
        throw error;
      const existing = await published.client.send(
        new HeadObjectCommand(target),
        { abortSignal: signal },
      );
      if (existing.ContentLength !== body.byteLength)
        throw Error("Object conflict");
      const file = await published.client.send(new GetObjectCommand(target), {
        abortSignal: signal,
      });
      if (
        !file.Body ||
        createHash("sha256")
          .update(await file.Body.transformToByteArray())
          .digest("hex") !== digest
      )
        throw Error("Object conflict");
    }
    manifest.push({ path, mime, digest, bytes: body.byteLength });
  }
  return manifest;
}

// Bind privately with an approved-bucket-only Object Read token.
export function objectReader(store: Store) {
  return async (request: Request) => {
    const deny = () => new Response(null, { status: 403 });
    try {
      const u = new URL(request.url);
      if (
        request.method !== "GET" ||
        u.origin !== "https://reader.internal" ||
        !/^\/approved\/[a-f0-9-]{36}\/[a-f0-9]{64}$/.test(u.pathname)
      )
        return deny();
      const { Body } = await store.client.send(
        new GetObjectCommand({
          Bucket: store.bucket,
          Key: u.pathname.slice(1),
        }),
      );
      return Body
        ? new Response(Body.transformToWebStream(), {
            headers: { "Cache-Control": "private, no-store" },
          })
        : deny();
    } catch {
      return deny();
    }
  };
}
