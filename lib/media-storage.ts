import "server-only";
import {
  S3Client,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { Readable } from "node:stream";
import { preview } from "./core";
import { check } from "./media";
const state = globalThis as typeof globalThis & { blobs?: Map<string, Buffer> };
const blobs = (state.blobs ??= new Map());
export function key(id: string, purpose: string, kind: string, video: boolean) {
  const prefix =
    kind === "pending"
      ? "quarantine"
      : purpose !== "memory"
        ? purpose === "cover"
          ? "gift-covers"
          : "avatars"
        : kind === "original"
          ? "originals"
          : kind === "display"
            ? "processed"
            : video
              ? "posters"
              : "thumbnails";
  return prefix + "/" + id + "/" + kind;
}
let client: S3Client;
export function storage() {
  const {
    R2_BUCKET_NAME: Bucket,
    R2_ACCOUNT_ID: account,
    R2_ACCESS_KEY_ID: accessKeyId,
    R2_SECRET_ACCESS_KEY: secretAccessKey,
    R2_ENDPOINT,
  } = process.env;
  const demo = preview();
  if (!demo) {
    const endpoint = "https://" + account + ".r2.cloudflarestorage.com";
    check(
      Bucket &&
        account &&
        /^[a-f0-9]{32}$/i.test(account) &&
        accessKeyId &&
        secretAccessKey &&
        (!R2_ENDPOINT || R2_ENDPOINT === endpoint),
      "Storage unavailable.",
    );
    client ??= new S3Client({
      region: "auto",
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return {
    async authorize(id: string, size: number, mime: string) {
      if (demo) return "/api/media?id=" + id;
      return getSignedUrl(
        client,
        new PutObjectCommand({
          Bucket,
          Key: key(id, "", "pending", false),
          ContentLength: size,
          ContentType: mime,
        }),
        {
          expiresIn: 900,
          signableHeaders: new Set(["content-type", "content-length"]),
        },
      );
    },
    async verify(Key: string, size: number) {
      check(
        (demo
          ? blobs.get(Key)?.length
          : (await client.send(new HeadObjectCommand({ Bucket, Key })))
              .ContentLength) === size,
        "Upload incomplete.",
      );
    },
    async put(Key: string, Body: Buffer, ContentType: string) {
      if (demo) {
        blobs.set(Key, Body);
        return;
      }
      await client.send(
        new PutObjectCommand({ Bucket, Key, Body, ContentType }),
      );
    },
    async read(Key: string, range?: [number, number]) {
      if (demo) {
        const b = blobs.get(Key);
        check(b);
        return Readable.from([range ? b.subarray(range[0], range[1] + 1) : b]);
      }
      const r = await client.send(
        new GetObjectCommand({
          Bucket,
          Key,
          Range: range ? "bytes=" + range.join("-") : undefined,
        }),
      );
      return r.Body as Readable;
    },
    async remove(Key: string) {
      if (demo) blobs.delete(Key);
      else await client.send(new DeleteObjectCommand({ Bucket, Key }));
    },
  };
}
