const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "metadata.google.internal",
  "metadata.goog",
]);

const ALLOWED_HOST_SUFFIXES = [
  "livemasjid.com",
  "mega.nz",
  "mega.co.nz",
  "mixlr.com",
  "alhilal.co.za",
  "soundupload.co.za",
  "dropbox.com",
  "dropboxusercontent.com",
  "captivate.fm",
  "jwplatform.com",
  "jwplayer.com",
  "soundcloud.com",
  "sndcdn.com",
  "archive.org",
];

const isPrivateIpv4 = (hostname) => {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(hostname);
  if (!match) {
    return false;
  }

  const octets = match.slice(1).map(Number);
  if (octets.some((value) => value > 255)) {
    return true;
  }

  const [a, b] = octets;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;

  return false;
};

const isPrivateIpv6 = (hostname) => {
  const normalized = hostname.toLowerCase();
  return (
    normalized === "::1" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe80:")
  );
};

const isAllowedHostname = (hostname) => {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!normalized || BLOCKED_HOSTNAMES.has(normalized)) {
    return false;
  }

  if (isPrivateIpv4(normalized) || isPrivateIpv6(normalized)) {
    return false;
  }

  return ALLOWED_HOST_SUFFIXES.some(
    (suffix) => normalized === suffix || normalized.endsWith(`.${suffix}`),
  );
};

export const assertProxyAudioUrlAllowed = (targetUrl) => {
  if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) {
    throw new Error("Invalid audio URL.");
  }

  let parsed;
  try {
    parsed = new URL(targetUrl);
  } catch {
    throw new Error("Invalid audio URL.");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Invalid audio URL.");
  }

  if (!isAllowedHostname(parsed.hostname)) {
    throw new Error("Audio host is not allowed.");
  }

  return parsed.toString();
};
