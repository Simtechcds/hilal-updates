#!/usr/bin/env node
/**
 * Sync Dropbox NE /iHilal + /Khatani → MEGA S4 bucket (same folder names).
 *
 * With S4_PREFIX empty (shared `latest` bucket):
 *   Dropbox /iHilal/x.mp3  →  s3://latest/iHilal/x.mp3
 *   Dropbox /Khatani/y.mp3 →  s3://latest/Khatani/y.mp3
 *
 *   node scripts/sync-dropbox-ne-to-s4.mjs
 *   node scripts/sync-dropbox-ne-to-s4.mjs --dry-run
 *   node scripts/sync-dropbox-ne-to-s4.mjs --folder=iHilal
 */
import "../worker/load-env.js";
import { resolveDropboxAccessToken, getDropboxRuntimeConfig } from "../worker/dropbox-runtime.js";
import { normalizeDropboxFolderPath } from "../worker/dropbox-upload-service.js";
import {
  maskS4RuntimeConfig,
  requireS4RuntimeConfig,
  buildS4ObjectKey,
  isS4AudioName,
  normalizeS4Folder,
} from "../worker/s4-runtime.js";
import {
  createS4Client,
  listS4FolderAudio,
  putS4Object,
  mimeForAudioName,
} from "../worker/s4-upload-service.js";
import { AUDIO_FETCH_TIMEOUT_MS, fetchWithTimeout } from "../worker/http.js";

function parseArgs(argv) {
  const flags = new Set(argv.filter((a) => a.startsWith("--") && !a.includes("=")));
  const folderFlag = argv.find((a) => a.startsWith("--folder="));
  return {
    dryRun: flags.has("--dry-run"),
    help: flags.has("--help") || flags.has("-h"),
    folderOnly: folderFlag
      ? normalizeS4Folder(folderFlag.slice("--folder=".length))
      : "",
  };
}

function sizeDiffers(a, b, tolerance = 32) {
  return Math.abs((Number(a) || 0) - (Number(b) || 0)) > tolerance;
}

async function dropboxJson(accessToken, endpoint, payload) {
  const resp = await fetchWithTimeout(`https://api.dropboxapi.com/2/${endpoint}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload ?? null),
  });
  const text = await resp.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  if (!resp.ok) {
    throw new Error(`Dropbox ${endpoint} ${resp.status}: ${text.slice(0, 300)}`);
  }
  return data;
}

async function dropboxListRecursive(accessToken, folder) {
  const out = new Map();
  const path = normalizeDropboxFolderPath(folder) || `/${normalizeS4Folder(folder)}`;
  const folderEsc = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const strip = new RegExp(`^${folderEsc}/?`, "i");

  const consume = (entries) => {
    for (const entry of entries || []) {
      if (entry?.[".tag"] !== "file") continue;
      const full = String(entry.path_display || entry.path_lower || "");
      const rel = full.replace(strip, "").replace(/^\/+/, "");
      if (!rel || !isS4AudioName(rel)) continue;
      out.set(rel.replace(/\\/g, "/"), {
        path: full,
        size: Number(entry.size) || 0,
      });
    }
  };

  let data = await dropboxJson(accessToken, "files/list_folder", {
    path,
    recursive: true,
    include_mounted_folders: true,
    include_non_downloadable_files: false,
  });
  consume(data.entries);
  while (data.has_more) {
    data = await dropboxJson(accessToken, "files/list_folder/continue", {
      cursor: data.cursor,
    });
    consume(data.entries);
  }
  return out;
}

async function downloadDropbox(accessToken, dropboxPath) {
  const resp = await fetchWithTimeout(
    "https://content.dropboxapi.com/2/files/download",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Dropbox-API-Arg": JSON.stringify({ path: dropboxPath }),
      },
    },
    AUDIO_FETCH_TIMEOUT_MS,
  );
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(`Dropbox download ${resp.status}: ${text.slice(0, 200)}`);
  }
  return Buffer.from(await resp.arrayBuffer());
}

async function syncFolder({ accessToken, s4Cfg, client, folder, dryRun, stats }) {
  console.log(`\n=== ${folder} ===`);
  const [dropMap, s4Map] = await Promise.all([
    dropboxListRecursive(accessToken, `/${folder}`),
    listS4FolderAudio(client, s4Cfg, folder),
  ]);
  console.log(`Dropbox ${folder}: ${dropMap.size} · S4 ${folder}: ${s4Map.size}`);

  for (const [rel, meta] of dropMap) {
    const existing = s4Map.get(rel);
    if (existing && !sizeDiffers(existing.size, meta.size)) {
      stats.skipped += 1;
      continue;
    }
    const key = buildS4ObjectKey({ folder, fileName: rel, prefix: s4Cfg.prefix });
    console.log(`${dryRun ? "PLAN" : "PUT "} ${key} (${meta.size} bytes)`);
    if (dryRun) {
      stats.uploaded += 1;
      continue;
    }
    try {
      const buf = await downloadDropbox(accessToken, meta.path);
      await putS4Object(client, s4Cfg, key, buf, mimeForAudioName(rel));
      stats.uploaded += 1;
      s4Map.set(rel, { key, size: buf.length });
    } catch (error) {
      stats.errors.push(`${rel}: ${error.message}`);
      console.error(`  FAIL ${rel}: ${error.message}`);
    }
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(`Usage: node scripts/sync-dropbox-ne-to-s4.mjs [--dry-run] [--folder=iHilal|Khatani]`);
    return;
  }

  const dropbox = getDropboxRuntimeConfig();
  if (!dropbox.configured) {
    throw new Error("Dropbox NE is not configured");
  }
  const s4Cfg = requireS4RuntimeConfig();
  const accessToken = await resolveDropboxAccessToken();
  const client = createS4Client(s4Cfg);

  console.log("Dropbox NE configured:", dropbox.usesRefreshToken ? "refresh-token" : "token");
  console.log("MEGA S4:", maskS4RuntimeConfig(s4Cfg));
  console.log(`mode: ${opts.dryRun ? "DRY-RUN" : "APPLY"}`);

  const folders = opts.folderOnly
    ? [opts.folderOnly]
    : [s4Cfg.hilalFolder, s4Cfg.khataniFolder];

  const stats = { uploaded: 0, skipped: 0, errors: [] };
  for (const folder of folders) {
    await syncFolder({
      accessToken,
      s4Cfg,
      client,
      folder,
      dryRun: opts.dryRun,
      stats,
    });
  }

  console.log(
    `\nDone. uploaded=${stats.uploaded} skipped=${stats.skipped} errors=${stats.errors.length}`,
  );
  if (stats.errors.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error.message || error);
  process.exit(1);
});
