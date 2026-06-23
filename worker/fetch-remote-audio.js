import { AUDIO_FETCH_TIMEOUT_MS, fetchWithTimeout } from "./http.js";
import { fetchMegaAudioBuffer, parseMegaFileUrl } from "./mega-shared-utils.js";

const isLikelyMp3Buffer = (buffer) => {
  if (!buffer || buffer.length < 256) {
    return false;
  }

  if (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) {
    return true;
  }

  return buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
};

const fetchHttpAudioBuffer = async (url, { onProgress } = {}) => {
  onProgress?.({
    step: "extract",
    status: "active",
    message: "Downloading source audio…",
    percent: 18,
  });

  const response = await fetchWithTimeout(
    url,
    {
      headers: {
        "User-Agent": "hilal-updates-audio-fetch/1.0",
        Accept: "audio/mpeg,audio/*,*/*",
      },
      redirect: "follow",
    },
    AUDIO_FETCH_TIMEOUT_MS,
  );

  if (!response.ok) {
    throw new Error(`Failed to download audio (HTTP ${response.status}).`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  if (!isLikelyMp3Buffer(buffer)) {
    throw new Error("Downloaded file does not look like a valid MP3.");
  }

  onProgress?.({
    step: "extract",
    status: "done",
    message: `Downloaded ${Math.round(buffer.length / 1024 / 1024)} MB source audio.`,
    percent: 40,
  });

  return buffer;
};

export const fetchRemoteAudioBuffer = async (url, { onProgress } = {}) => {
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("A valid http(s) audio URL is required.");
  }

  if (parseMegaFileUrl(url)) {
    return fetchMegaAudioBuffer(url, { onProgress });
  }

  return fetchHttpAudioBuffer(url, { onProgress });
};
