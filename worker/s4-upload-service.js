/**
 * Upload tagged audio to MEGA S4 (S3-compatible), mirroring Dropbox NE folders.
 */

import fs from "node:fs/promises";
import {
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import {
  buildS4ObjectKey,
  getS4RuntimeConfig,
  isS4AudioName,
  normalizeS4Folder,
  requireS4RuntimeConfig,
} from "./s4-runtime.js";

const AUDIO_MIME = {
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
  ".ogg": "audio/ogg",
};

export function mimeForAudioName(name) {
  const lower = String(name || "").toLowerCase();
  const dot = lower.lastIndexOf(".");
  return AUDIO_MIME[dot >= 0 ? lower.slice(dot) : ""] || "application/octet-stream";
}

export function createS4Client(cfg = requireS4RuntimeConfig()) {
  return new S3Client({
    region: cfg.region || "auto",
    endpoint: cfg.endpoint,
    forcePathStyle: true,
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });
}

export async function headS4Object(client, cfg, key) {
  try {
    const resp = await client.send(
      new HeadObjectCommand({ Bucket: cfg.bucket, Key: key }),
    );
    return {
      size: Number(resp.ContentLength) || 0,
      etag: resp.ETag,
      lastModified: resp.LastModified,
    };
  } catch (error) {
    if (error?.$metadata?.httpStatusCode === 404 || error?.name === "NotFound") {
      return null;
    }
    throw error;
  }
}

export async function putS4Object(client, cfg, key, body, contentType) {
  await client.send(
    new PutObjectCommand({
      Bucket: cfg.bucket,
      Key: key,
      Body: body,
      ContentType: contentType || "audio/mpeg",
    }),
  );
}

export async function deleteS4Object(client, cfg, key) {
  await client.send(new DeleteObjectCommand({ Bucket: cfg.bucket, Key: key }));
}

/**
 * List audio objects under prefix/folder.
 * Map key = relative path under the folder (posix).
 */
export async function listS4FolderAudio(client, cfg, folder) {
  const folderNorm = normalizeS4Folder(folder);
  const root = [cfg.prefix, folderNorm].filter(Boolean).join("/");
  const listPrefix = root ? `${root}/` : "";
  const out = new Map();
  let token;
  do {
    const resp = await client.send(
      new ListObjectsV2Command({
        Bucket: cfg.bucket,
        Prefix: listPrefix || undefined,
        ContinuationToken: token,
      }),
    );
    for (const obj of resp.Contents || []) {
      const key = String(obj.Key || "");
      if (!key || key.endsWith("/")) continue;
      const rel = listPrefix ? key.slice(listPrefix.length) : key;
      if (!rel || !isS4AudioName(rel)) continue;
      out.set(rel.replace(/\\/g, "/"), {
        key,
        size: Number(obj.Size) || 0,
        etag: obj.ETag,
        lastModified: obj.LastModified,
      });
    }
    token = resp.IsTruncated ? resp.NextContinuationToken : undefined;
  } while (token);
  return out;
}

/**
 * Upload a local audio file into the Hilal or Khatani S4 folder.
 */
export async function uploadToS4({
  audioFilePath,
  folder,
  fileName,
  body,
  mode = "add",
  client: existingClient,
}) {
  const cfg = requireS4RuntimeConfig();
  const client = existingClient || createS4Client(cfg);
  const key = buildS4ObjectKey({ folder, fileName, prefix: cfg.prefix });
  const existing = await headS4Object(client, cfg, key);

  if (mode !== "overwrite" && existing) {
    console.log(`[S4] Already present, skipping: ${key}`);
    return {
      key,
      bucket: cfg.bucket,
      skipped: true,
      fileSize: existing.size,
      endpoint: cfg.endpoint,
    };
  }

  const buffer = body || (await fs.readFile(audioFilePath));
  console.log(`[S4] Uploading ${key} (${buffer.length} bytes)`);
  await putS4Object(client, cfg, key, buffer, mimeForAudioName(fileName));

  return {
    key,
    bucket: cfg.bucket,
    skipped: false,
    fileSize: buffer.length,
    endpoint: cfg.endpoint,
  };
}

/** Soft mirror after Dropbox — never throws to the caller. */
export async function mirrorTaggedAudioToS4({
  audioFilePath,
  folder,
  fileName,
  replaceExisting = false,
  previousFileName = "",
}) {
  const cfg = getS4RuntimeConfig();
  if (!cfg.configured) {
    console.log("[S4] Not configured — skipping MEGA S4 mirror.");
    return null;
  }

  try {
    const client = createS4Client(cfg);
    if (replaceExisting && previousFileName && previousFileName !== fileName) {
      const oldKey = buildS4ObjectKey({
        folder,
        fileName: previousFileName,
        prefix: cfg.prefix,
      });
      await deleteS4Object(client, cfg, oldKey).catch((error) => {
        console.warn(`[S4] Old object left in place: ${error.message}`);
      });
    }

    return await uploadToS4({
      audioFilePath,
      folder,
      fileName,
      mode: replaceExisting ? "overwrite" : "add",
      client,
    });
  } catch (error) {
    console.error(`[S4] Mirror failed: ${error.message}`);
    return { error: error.message };
  }
}
