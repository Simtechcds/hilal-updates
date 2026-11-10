import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import os from "node:os";
import path from "node:path";
import { AUDIO_FETCH_TIMEOUT_MS, fetchWithTimeout, withRetry } from "../http.js";
import { fetchRemoteAudioBuffer } from "../fetch-remote-audio.js";
import { createProviderEpisodeId, getTimestamp, normalizeValue, CAPTIVATE_API_BASE_URL } from "./shared.js";
import { buildOutputAudioFileName } from "../output-audio-filename.js";
import { episodeIdOf, episodeTitleOf, pickEpisodeToReplace } from "../replace-episode.js";

/**
 * Build a multipart/form-data body as a Buffer without using the native
 * FormData + Blob API, which stalls on Node v22+ with large binary payloads.
 *
 * @param {Array<{ name: string, value: string | Buffer, filename?: string, contentType?: string }>} fields
 * @returns {{ body: Buffer, contentType: string }}
 */
const buildMultipartBody = (fields) => {
  const boundary = `----HilalBoundary${randomBytes(12).toString("hex")}`;
  const parts = [];

  for (const field of fields) {
    const isFile = Buffer.isBuffer(field.value);
    const disposition = isFile
      ? `Content-Disposition: form-data; name="${field.name}"; filename="${field.filename ?? field.name}"`
      : `Content-Disposition: form-data; name="${field.name}"`;
    const type = isFile ? `Content-Type: ${field.contentType ?? "application/octet-stream"}` : null;

    const header = [
      `--${boundary}`,
      disposition,
      ...(type ? [type] : []),
      "",
      "",
    ].join("\r\n");

    parts.push(Buffer.from(header, "utf8"));
    parts.push(isFile ? field.value : Buffer.from(String(field.value), "utf8"));
    parts.push(Buffer.from("\r\n", "utf8"));
  }

  parts.push(Buffer.from(`--${boundary}--\r\n`, "utf8"));
  return {
    body: Buffer.concat(parts),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
};

/**
 * Captivate episode titles must use " - " separators:
 * "02 August 2026 - Morning Discourses - Mufti Yusuf Desai"
 */
const formatCaptivateEpisodeTitle = (metadata = {}) => {
  const raw = String(metadata.title ?? "").trim();
  if (!raw) return raw;

  if (/\s[-–—]\s/.test(raw)) {
    return raw
      .split(/\s+[-–—]\s+/)
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" - ");
  }

  const speaker = String(metadata.artist ?? "").trim();
  const category = String(metadata.category ?? metadata.album ?? "").trim();
  const displayCategory =
    category === "Morning" || category === "Morning Program"
      ? "Morning Discourses"
      : category;

  const dateMatch = raw.match(/^(\d{1,2}\s+[A-Za-z]+\s+20\d{2})\b/);
  if (dateMatch) {
    const dateStr = dateMatch[1];
    let rest = raw.slice(dateMatch[0].length).trim();
    if (speaker && rest.toLowerCase().endsWith(speaker.toLowerCase())) {
      rest = rest.slice(0, -speaker.length).trim();
    }
    const mid = rest || displayCategory;
    return [dateStr, mid, speaker].filter(Boolean).join(" - ");
  }

  return raw;
};

const buildPayload = ({ job, config, route, credentials }) => {
  const episodeTitle = formatCaptivateEpisodeTitle(job.metadata);
  return {
    provider: config.provider,
    authentication: {
      userId: credentials.userId,
      apiKey: credentials.apiKey,
    },
    feedUrl: route.feedUrl,
    defaults: config.defaults,
    sourceItem: job.sourceItem,
    metadata: {
      ...job.metadata,
      title: episodeTitle,
      // Episode art is intentionally not sent to Captivate (show artwork is used).
      thumbnail: undefined,
    },
    publishing: job.publishing,
  };
};

const publishDryRun = ({ job, config, route, credentials }) => ({
  mode: "dry-run",
  request: buildPayload({ job, config, route, credentials }),
  response: {
    providerEpisodeId: createProviderEpisodeId(job.jobId),
    publishedAt: getTimestamp(),
    status: "simulated",
  },
});

const normalizeUrl = (value) => normalizeValue(String(value ?? "").replace(/\/+$/, ""));

const PLACEHOLDER_VALUES = new Set(["pending", "todo", "tbd", "placeholder", "none", "n/a"]);

const getShowIdFromMap = ({ route, showIdMap }) => {
  const feedSlug = String(route.feedUrl ?? "")
    .replace(/\/+$/, "")
    .split("/")
    .filter(Boolean)
    .at(-1);

  const mappedId =
    showIdMap?.[route.routeId] ??
    showIdMap?.[route.feedUrl] ??
    (feedSlug ? showIdMap?.[feedSlug] : undefined);

  if (typeof mappedId !== "string" || mappedId.trim().length === 0) {
    return undefined;
  }
  const trimmed = mappedId.trim();
  if (PLACEHOLDER_VALUES.has(trimmed.toLowerCase())) {
    throw new Error(
      `Show ID for route "${route.routeId}" is set to placeholder value "${trimmed}". ` +
      `Run "node worker/captivate/get-shows.js" to retrieve real Captivate show IDs and update CAPTIVATE_SHOW_ID_MAP in .env.`,
    );
  }
  return trimmed;
};

const getFeedCandidates = (show) =>
  [
    show?.feedUrl,
    show?.feed_url,
    show?.rssFeed,
    show?.rss_feed,
    show?.rss,
    show?.feed,
  ]
    .map((value) => String(value ?? "").trim())
    .filter(Boolean);

const resolveShowId = ({ route, shows, showIdMap }) => {
  const mappedShowId = getShowIdFromMap({ route, showIdMap });

  if (mappedShowId) {
    return mappedShowId;
  }

  const matchingShow = shows.find((show) => {
    const feedCandidates = getFeedCandidates(show);
    return feedCandidates.some((candidate) => normalizeUrl(candidate) === normalizeUrl(route.feedUrl));
  });

  const showId = matchingShow?.id ?? matchingShow?.showId ?? matchingShow?.shows_id;
  if (typeof showId === "string" && showId.trim().length > 0) {
    return showId.trim();
  }

  throw new Error(
    `Unable to resolve a Captivate show for route "${route.routeId}". Add CAPTIVATE_SHOW_ID_MAP with a route-to-show mapping if the feed URL does not match automatically.`,
  );
};

const downloadAudioToTempFile = async (audioUrl) => {
  if (!audioUrl) {
    throw new Error("Audio URL is required for live Captivate publishing.");
  }

  let audioBuffer;
  try {
    audioBuffer = await fetchRemoteAudioBuffer(audioUrl);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Unable to download source audio for Captivate (${audioUrl}): ${detail}`);
  }

  const extensionFromUrl = (() => {
    try {
      return path.extname(new URL(audioUrl).pathname) || ".mp3";
    } catch {
      return ".mp3";
    }
  })();
  const tempDirectory = await mkdtemp(path.join(os.tmpdir(), "hilal-captivate-"));
  const filePath = path.join(tempDirectory, `episode${extensionFromUrl}`);
  await writeFile(filePath, audioBuffer);

  return {
    filePath,
    cleanup: () => rm(tempDirectory, { recursive: true, force: true }),
  };
};

const resolveEpisodeAudioFile = async (job) => {
  const preparedAudioPath = job.sourceItem?.preparedAudioPath;
  if (preparedAudioPath && preparedAudioPath.trim().length > 0) {
    try {
      await readFile(preparedAudioPath);
      return {
        filePath: preparedAudioPath,
        cleanup: async () => {},
      };
    } catch {
      // Prepared file missing — fall through to download from source URL
      console.log(`[Captivate] Prepared audio file not found at "${preparedAudioPath}", downloading from source.`);
    }
  }

  return downloadAudioToTempFile(job.sourceItem.audioUrl);
};

const getPublishDate = (job) => {
  const sourceDate = job.approvedAt ?? job.createdAt ?? getTimestamp();
  return new Date(sourceDate).toISOString().slice(0, 10);
};

const parseCaptivateResponse = async (response) => {
  const contentType = response.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  return response.text();
};

const assertCaptivateResponse = async (response, message) => {
  const data = await parseCaptivateResponse(response);

  if (!response.ok) {
    const detail = typeof data === "string" ? data : JSON.stringify(data);
    throw new Error(`${message} (${response.status}): ${detail}`);
  }

  return data;
};

const authenticateCaptivate = async (credentials) => {
  const body = new URLSearchParams({
    username: credentials.userId,
    token: credentials.apiKey,
  });

  const response = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL}/authenticate/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await assertCaptivateResponse(response, "Captivate authentication failed");

  const token = data?.user?.token;
  if (typeof token !== "string" || token.trim().length === 0) {
    throw new Error("Captivate authentication did not return a bearer token.");
  }

  return token;
};

const getCaptivateShows = async ({ credentials, token }) => {
  const response = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL}/users/${credentials.userId}/shows`, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  const data = await assertCaptivateResponse(response, "Unable to load Captivate shows");
  return Array.isArray(data?.shows) ? data.shows : [];
};

const uploadCaptivateMedia = async ({ token, showId, filePath, fileName }) => {
  const audioBuffer = await readFile(filePath);
  const uploadFileName = fileName || path.basename(filePath);

  const mediaId = await withRetry(
    async () => {
      const { body, contentType } = buildMultipartBody([
        {
          name: "file",
          value: audioBuffer,
          filename: uploadFileName,
          contentType: "audio/mpeg",
        },
      ]);

      const response = await fetchWithTimeout(
        `${CAPTIVATE_API_BASE_URL}/shows/${showId}/media`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": contentType,
          },
          body,
        },
        AUDIO_FETCH_TIMEOUT_MS,
      );
      const data = await assertCaptivateResponse(response, "Captivate media upload failed");

      const id = data?.media?.id;
      if (typeof id !== "string" || id.trim().length === 0) {
        throw new Error("Captivate media upload did not return a media id.");
      }

      return id;
    },
    { retries: 2, delayMs: 5_000, label: `Captivate media upload to show ${showId}` },
  );

  return mediaId;
};

const listShowEpisodes = async ({ token, showId }) => {
  const response = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL}/shows/${showId}/episodes`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await assertCaptivateResponse(response, "Could not list Captivate episodes");
  const episodes = data?.episodes ?? data?.data?.episodes ?? (Array.isArray(data) ? data : []);
  return Array.isArray(episodes) ? episodes : [];
};

const updateCaptivateEpisodeMedia = async ({ token, episode, showId, mediaId, title }) => {
  const nextTitle = title || episodeTitleOf(episode);
  const { body, contentType } = buildMultipartBody([
    { name: "shows_id", value: showId },
    { name: "title", value: nextTitle },
    { name: "itunes_title", value: nextTitle },
    { name: "media_id", value: mediaId },
    { name: "status", value: String(episode.status || "Published") },
    ...(episode.date ? [{ name: "date", value: String(episode.date) }] : []),
  ]);
  const response = await fetchWithTimeout(
    `${CAPTIVATE_API_BASE_URL}/episodes/${episodeIdOf(episode)}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": contentType,
      },
      body,
    },
  );
  return assertCaptivateResponse(response, "Could not replace the Captivate audio");
};

const createCaptivateEpisode = async ({ token, payload, showId, mediaId, job }) => {
  const episodeStatus = job.publishing?.episodeStatus ?? "published";
  const statusValue = episodeStatus.charAt(0).toUpperCase() + episodeStatus.slice(1);
  const episodeTitle = formatCaptivateEpisodeTitle(payload.metadata);

  const params = new URLSearchParams();
  params.append("shows_id", showId);
  params.append("title", episodeTitle);
  params.append("itunes_title", episodeTitle);
  params.append("media_id", mediaId);
  params.append("date", getPublishDate(job));
  params.append("episode_type", "full");
  params.append("shownotes", payload.metadata.notes || episodeTitle);
  params.append("summary", payload.metadata.notes || episodeTitle);
  params.append("status", statusValue);
  params.append("author", payload.defaults.author ?? "");
  params.append("explicit", String(Boolean(payload.defaults.explicit)));
  // Intentionally omit: episode_number, link (episode URL), episode_art (thumbnail)

  const response = await fetchWithTimeout(`${CAPTIVATE_API_BASE_URL}/episodes`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  });

  return assertCaptivateResponse(response, "Captivate episode creation failed");
};

const publishLive = async ({ job, config, route, credentials, showIdMap }) => {
  const payload = buildPayload({ job, config, route, credentials });
  const token = await authenticateCaptivate(credentials);
  const shows = await getCaptivateShows({ credentials, token });
  if (!Array.isArray(shows) || shows.length === 0) {
    throw new Error("Captivate returned no available shows for this account.");
  }

  const showId = resolveShowId({ route, shows, showIdMap });
  const { filePath, cleanup } = await resolveEpisodeAudioFile(job);
  const uploadFileName = buildOutputAudioFileName(payload.metadata.title);

  try {
    console.log(`[Captivate] Uploading media as "${uploadFileName}" (not source basename "${path.basename(filePath)}")`);
    const mediaId = await uploadCaptivateMedia({
      token,
      showId,
      filePath,
      fileName: uploadFileName,
    });
    if (job.publishing?.replaceExisting) {
      const episodes = await listShowEpisodes({ token, showId });
      const picked = pickEpisodeToReplace(episodes, {
        title: job.metadata?.replaceMatchTitle || payload.metadata.title,
        recordedAt: job.metadata?.recordedAt || job.metadata?.replaceMatchTitle || job.metadata?.title,
      });
      if (picked.ambiguous) {
        throw new Error("More than one Captivate episode matches this lecture, so nothing was removed.");
      }
      if (!picked.episode) {
        throw new Error("No Captivate episode matches this lecture, so the old audio was not removed and nothing new was published.");
      }
      console.log(`[Captivate] Replacing episode ${episodeIdOf(picked.episode)} with the new audio`);
      const data = await updateCaptivateEpisodeMedia({
        token,
        episode: picked.episode,
        showId,
        mediaId,
        title: payload.metadata.title,
      });
      return {
        mode: "live",
        request: payload,
        response: {
          providerEpisodeId: episodeIdOf(picked.episode),
          publishedAt: data?.episode?.updated_at ?? data?.updated_at ?? getTimestamp(),
          status: "replaced",
          raw: data,
        },
      };
    }
    const data = await createCaptivateEpisode({ token, payload, showId, mediaId, job });

    return {
      mode: "live",
      request: payload,
      response: {
        providerEpisodeId: data?.episode?.id ?? data?.id ?? createProviderEpisodeId(job.jobId),
        publishedAt: data?.episode?.created_at ?? data?.publishedAt ?? getTimestamp(),
        status: "published",
        raw: data,
      },
    };
  } finally {
    await cleanup();
  }
};

export const publishToCaptivate = async ({ job, config, route, credentials, live, showIdMap }) =>
  live
    ? publishLive({ job, config, route, credentials, showIdMap })
    : publishDryRun({ job, config, route, credentials });
