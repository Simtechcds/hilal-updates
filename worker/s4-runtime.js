/**
 * MEGA S4 (S3-compatible) runtime — mirrors Dropbox NE /iHilal and /Khatani.
 *
 * Shared bucket `latest`. With S4_PREFIX empty (recommended):
 *   Dropbox `/iHilal/x.mp3` → `iHilal/x.mp3`
 *   Dropbox `/Khatani/x.mp3` → `Khatani/x.mp3`
 */

const AUDIO_EXT_RE = /\.(mp3|wav|m4a|aac|flac|ogg)$/i;

function env(...keys) {
  for (const key of keys) {
    const value = String(process.env[key] || "").trim();
    if (value) return value;
  }
  return "";
}

function normalizeEndpoint(raw) {
  let endpoint = String(raw || "").trim();
  if (!endpoint) return "";
  if (!/^https?:\/\//i.test(endpoint)) endpoint = `https://${endpoint}`;
  return endpoint.replace(/\/+$/, "");
}

/** Strip leading/trailing slashes; keep inner path segments. */
export function normalizeS4Folder(folder) {
  return String(folder ?? "")
    .replace(/\\/g, "/")
    .split("/")
    .map((segment) => segment.trim())
    .filter(Boolean)
    .join("/");
}

export function isS4AudioName(name) {
  return AUDIO_EXT_RE.test(String(name || ""));
}

/**
 * Hostnames / bucket DNS names are not object-key prefixes.
 * e.g. "latest.s3.g.megas4.com" must not become part of the S3 key.
 */
export function sanitizeS4Prefix(raw) {
  const prefix = normalizeS4Folder(raw);
  if (!prefix) return "";
  if (/\.megas4\.com$/i.test(prefix) || /^https?:\/\//i.test(String(raw || "").trim())) {
    console.warn(
      `[S4] Ignoring S4_PREFIX="${prefix}" — that looks like a hostname, not a key prefix. Using bucket root.`,
    );
    return "";
  }
  return prefix;
}

export function getS4RuntimeConfig() {
  const accessKeyId = env("MEGA_NE_ACCESS_KEY_ID", "S4_ACCESS_KEY_ID", "AWS_ACCESS_KEY_ID");
  const secretAccessKey = env(
    "MEGA_NE_SECRET_ACCESS_KEY",
    "S4_SECRET_ACCESS_KEY",
    "AWS_SECRET_ACCESS_KEY",
  );
  const bucket = env("S4_BUCKET_NAME", "S4_BUCKET", "MEGA_S4_BUCKET");
  const endpoint = normalizeEndpoint(env("S4_ENDPOINT", "S4_ENDPOINT_REF", "MEGA_S4_ENDPOINT"));
  const region = env("S4_REGION", "AWS_REGION") || "auto";
  const prefix = sanitizeS4Prefix(env("S4_PREFIX"));
  const hilalFolder =
    normalizeS4Folder(env("S4_UPLOAD_FOLDER_HILAL", "DROPBOX_UPLOAD_FOLDER_HILAL")) || "iHilal";
  const khataniFolder =
    normalizeS4Folder(env("S4_UPLOAD_FOLDER_KHATANI", "DROPBOX_UPLOAD_FOLDER_KHATANI")) ||
    "Khatani";
  const configured = Boolean(accessKeyId && secretAccessKey && bucket && endpoint);

  return {
    accessKeyId,
    secretAccessKey,
    bucket,
    endpoint,
    region,
    prefix,
    hilalFolder,
    khataniFolder,
    configured,
  };
}

export function requireS4RuntimeConfig() {
  const cfg = getS4RuntimeConfig();
  if (!cfg.configured) {
    const missing = [];
    if (!cfg.accessKeyId) missing.push("MEGA_NE_ACCESS_KEY_ID");
    if (!cfg.secretAccessKey) missing.push("MEGA_NE_SECRET_ACCESS_KEY");
    if (!cfg.bucket) missing.push("S4_BUCKET_NAME");
    if (!cfg.endpoint) missing.push("S4_ENDPOINT");
    throw new Error(`Missing MEGA S4 env: ${missing.join(", ")}`);
  }
  return cfg;
}

export function maskS4RuntimeConfig(cfg = getS4RuntimeConfig()) {
  return {
    bucket: cfg.bucket || "(missing)",
    endpoint: cfg.endpoint || "(missing)",
    region: cfg.region || "auto",
    prefix: cfg.prefix || "(root)",
    hilalFolder: cfg.hilalFolder || "(missing)",
    khataniFolder: cfg.khataniFolder || "(missing)",
    accessKeyId: cfg.accessKeyId
      ? `${cfg.accessKeyId.slice(0, 6)}…(${cfg.accessKeyId.length})`
      : "(missing)",
    configured: cfg.configured,
  };
}

/**
 * Object key for a file under a Dropbox-style folder.
 * e.g. prefix="", folder=iHilal, file=a.mp3 → iHilal/a.mp3
 */
export function buildS4ObjectKey({ folder, fileName, prefix } = {}) {
  const cfg = getS4RuntimeConfig();
  const usePrefix = prefix === undefined ? cfg.prefix : sanitizeS4Prefix(prefix);
  const useFolder = normalizeS4Folder(folder);
  const name = String(fileName || "")
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .trim();
  if (!name || name.includes("..")) {
    throw new Error("Invalid S4 file name");
  }
  return [usePrefix, useFolder, name].filter(Boolean).join("/");
}

/** Folder used for this publish (Hilal vs Khatani). */
export function s4FolderForPublish({ isKhatani = false, archiveFolder = "" } = {}) {
  const cfg = getS4RuntimeConfig();
  const fromArchive = normalizeS4Folder(archiveFolder);
  if (fromArchive) return fromArchive;
  return isKhatani ? cfg.khataniFolder : cfg.hilalFolder;
}
