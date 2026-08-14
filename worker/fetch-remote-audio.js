import { AUDIO_FETCH_TIMEOUT_MS, fetchWithTimeout, withRetry } from "./http.js";
import {
  fetchMegaAudioBuffer,
  fetchMegaFromPublicLink,
  isMegaPublicFileUrl,
  parseMegaFileUrl,
} from "./mega-shared-utils.js";
import { tryRepairMegaFromUrl } from "./mega-repair-service.js";

const isLikelyMp3Buffer = (buffer) => {
  if (!buffer || buffer.length < 256) {
    return false;
  }

  if (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) {
    return true;
  }

  return buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
};

const describeUnexpectedDownload = (buffer, contentType) => {
  const trimmed = buffer.slice(0, 64).toString("utf8").replace(/\s+/g, " ").trim();

  if (trimmed.startsWith("<!") || trimmed.toLowerCase().startsWith("<html")) {
    return "Server returned an HTML page instead of audio (link may be blocked or expired).";
  }

  if (contentType && !contentType.includes("audio") && !contentType.includes("octet-stream")) {
    return `Server returned ${contentType} instead of audio.`;
  }

  return "Downloaded file does not look like a valid MP3.";
};

const buildHttpFetchHeaders = (url) => {
  const headers = {
    "User-Agent": "hilal-updates-audio-fetch/1.0",
    Accept: "audio/mpeg,audio/*,*/*",
  };

  if (/alhilal\.co\.za|soundupload\.co\.za/i.test(url)) {
    headers.Referer = "https://alhilal.co.za/";
  }

  if (/livemasjid\.com|cdn\.livemasjid\.com/i.test(url)) {
    headers.Referer = "https://www.livemasjid.com/";
  }

  return headers;
};

const fetchHttpAudioBuffer = async (url, { onProgress } = {}) => {
  onProgress?.({
    step: "extract",
    status: "active",
    message: "Downloading source audio…",
    percent: 18,
  });

  const buffer = await withRetry(
    async () => {
      const response = await fetchWithTimeout(
        url,
        {
          headers: buildHttpFetchHeaders(url),
          redirect: "follow",
        },
        AUDIO_FETCH_TIMEOUT_MS,
      );

      if (!response.ok) {
        throw new Error(`Failed to download audio (HTTP ${response.status}).`);
      }

      const contentType = response.headers.get("content-type") ?? "";
      const raw = Buffer.from(await response.arrayBuffer());

      if (!isLikelyMp3Buffer(raw)) {
        throw new Error(describeUnexpectedDownload(raw, contentType));
      }

      return raw;
    },
    { retries: 2, delayMs: 5_000, label: `Audio download from ${url}` },
  );

  onProgress?.({
    step: "extract",
    status: "done",
    message: `Downloaded ${Math.round(buffer.length / 1024 / 1024)} MB source audio.`,
    percent: 40,
  });

  return buffer;
};

export const fetchRemoteAudioBuffer = async (url, { onProgress, allowMegaRepair = true } = {}) => {
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("A valid http(s) audio URL is required.");
  }

  const fetchMegaWithRepair = async (targetUrl) => {
    try {
      return await fetchMegaAudioBuffer(targetUrl, { onProgress });
    } catch (error) {
      if (!allowMegaRepair || !parseMegaFileUrl(targetUrl)) {
        throw error;
      }

      onProgress?.({
        step: "extract",
        status: "active",
        message: "MEGA download failed — attempting login repair…",
        percent: 20,
      });

      const repaired = await tryRepairMegaFromUrl(targetUrl, { onProgress });
      if (!repaired?.audioUrl) {
        throw error;
      }

      onProgress?.({
        step: "extract",
        status: "active",
        message: "Retrying download after MEGA repair…",
        percent: 28,
      });

      return fetchMegaAudioBuffer(repaired.audioUrl, { onProgress });
    }
  };

  if (parseMegaFileUrl(url)) {
    return fetchMegaWithRepair(url);
  }

  if (isMegaPublicFileUrl(url)) {
    try {
      return await fetchMegaFromPublicLink(url, { onProgress });
    } catch (error) {
      if (!allowMegaRepair) {
        throw error;
      }

      const repaired = await tryRepairMegaFromUrl(url, { onProgress });
      if (repaired?.audioUrl) {
        return fetchMegaFromPublicLink(repaired.audioUrl, { onProgress });
      }

      throw error;
    }
  }

  return fetchHttpAudioBuffer(url, { onProgress });
};
