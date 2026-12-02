import path from "node:path";
import fs from "node:fs/promises";
import { parseBuffer } from "music-metadata";
import { runPublishJob } from "./captivate/run.js";
import { validateCaptivateRuntime } from "./captivate/runtime.js";
import { getTimestamp, resolveFromRoot, writeJson, readJson } from "./captivate/shared.js";
import { deleteDropboxFile, uploadToDropbox, normalizeDropboxFolderPath } from "./dropbox-upload-service.js";
import { prepareAudioForOutput } from "./prepare-audio-for-output.js";
import { getDropboxRuntimeConfig, resolveDropboxAccessToken } from "./dropbox-runtime.js";
import { loadArtworkBuffer } from "./load-artwork-buffer.js";
import { fetchRemoteAudioBuffer } from "./fetch-remote-audio.js";
import { readPreparedAudio, getPreparedAudioPath, savePreparedAudio } from "./prepared-audio-store.js";
import { AUDIO_OUTPUT_BITRATE_KBPS } from "./audio-output-config.js";
import { buildOutputAudioFileName } from "./output-audio-filename.js";
import { s4FolderForPublish } from "./s4-runtime.js";
import { mirrorTaggedAudioToS4 } from "./s4-upload-service.js";

const sanitizeSlug = (value) =>
  String(value ?? "audio")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "audio";

const createJobId = () => `pub_${Date.now()}`;

/**
 * Get duration in HH:MM:SS from an audio buffer using music-metadata.
 */
const getDurationFromBuffer = async (buffer) => {
  try {
    const meta = await parseBuffer(buffer, "audio/mpeg");
    const secs = meta.format.duration;
    if (!secs || !Number.isFinite(secs)) return "";
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = Math.floor(secs % 60);
    return h > 0
      ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
      : `${m}:${String(s).padStart(2, "0")}`;
  } catch {
    return "";
  }
};

const createPodcastJobPayload = ({ jobId, reviewItemId, metadata, audioUrl, preparedAudioPath, replaceExisting = false }) => ({
  jobId,
  status: "queued",
  createdAt: getTimestamp(),
  approvedAt: getTimestamp(),
  sourceItem: {
    id: reviewItemId,
    source: "Approve",
    audioUrl: audioUrl ?? "",
    preparedAudioPath: preparedAudioPath ?? "",
    duration: "00:00:00",
    size: "Unknown",
  },
  metadata: {
    title: metadata.title,
    artist: metadata.speaker,
    album: metadata.album,
    category: metadata.category,
    year: metadata.year,
    genre: metadata.genre,
    notes: metadata.notes,
    thumbnail: metadata.thumbnail,
    recordedAt: metadata.recordedAt || "",
    replaceMatchTitle: metadata.replaceMatchTitle || "",
  },
  publishing: {
    provider: "captivate",
    publishMode: "immediate",
    episodeStatus: "published",
    shouldTagAudioBeforeUpload: true,
    shouldEmbedArtwork: true,
    replaceExisting: Boolean(replaceExisting),
  },
});

const createCloudJobPayload = ({ jobId, reviewItemId, metadata, audioUrl, cloudDriveConfig }) => ({
  jobId,
  destination: "cloudDrive",
  status: "queued",
  createdAt: getTimestamp(),
  approvedAt: getTimestamp(),
  sourceItem: {
    id: reviewItemId,
    source: "Approve",
    audioUrl: audioUrl ?? "",
  },
  metadata,
  archive: {
    provider: cloudDriveConfig.provider,
    shareUrl: cloudDriveConfig.shareUrl,
    archiveFolder: cloudDriveConfig.archiveFolder,
  },
});

const createCloudResultPayload = ({ job, resultPath, uploadResult, duration }) => ({
  jobId: job.jobId,
  status: uploadResult ? "published" : "failed",
  publishedAt: getTimestamp(),
  provider: job.archive.provider,
  destination: "cloudDrive",
  archive: {
    targetUrl: uploadResult?.fileShareLink || uploadResult?.folderShareLink || job.archive.shareUrl,
    targetLabel: job.archive.archiveFolder,
    fileName: uploadResult?.fileName,
    fileSize: uploadResult?.fileSize,
    fileShareLink: uploadResult?.fileShareLink,
    uploadedAt: uploadResult?.uploadedAt,
    locationVerified: uploadResult?.locationVerified,
    bitrate: uploadResult?.bitrate,
    uploadError: uploadResult ? undefined : "Dropbox upload did not complete.",
  },
  duration: duration || "",
  episode: {
    title: job.metadata.title,
    audioUrl: job.sourceItem.audioUrl,
    artworkUrl: job.metadata.thumbnail,
  },
  tagging: {
    title: job.metadata.title,
    artist: job.metadata.speaker,
    album: job.metadata.album,
    category: job.metadata.category,
    year: job.metadata.year,
    genre: job.metadata.genre,
    thumbnail: job.metadata.thumbnail,
    bitrate: uploadResult?.bitrate,
  },
  resultPath: path.relative(resolveFromRoot(), resultPath).replaceAll("\\", "/"),
});

const toPublishedRecord = ({
  result,
  metadata,
  audioUrl,
  destination,
  targetLabel,
  targetUrl,
  provider,
  reviewItemId,
  jobFilePath,
  resultFilePath,
  routeId,
  archiveData,
}) => ({
  id: `${destination}-${result.jobId}`,
  reviewItemId,
  destination,
  status: result.status ?? "published",
  title: metadata.title,
  speaker: metadata.speaker,
  album: metadata.album,
  category: metadata.category,
  year: metadata.year,
  genre: metadata.genre,
  audioUrl,
  thumbnail: metadata.thumbnail,
  provider,
  targetLabel,
  targetUrl,
  routeId,
  jobFilePath,
  resultFilePath,
  archiveData: archiveData ?? null,
  createdAt: result.publishedAt,
  publishedAt: result.publishedAt,
});

const resolveTaggedAudio = async ({ audioUrl, metadata, preparedAudioKey }) => {
  if (preparedAudioKey) {
    try {
      const audioBuffer = await readPreparedAudio(preparedAudioKey);
      return {
        audioBuffer,
        bitrate: AUDIO_OUTPUT_BITRATE_KBPS,
        preparedAudioPath: getPreparedAudioPath(preparedAudioKey),
      };
    } catch {
      // Prepared file missing (cancelled or expired) — fall through to remote download
      console.log(`[Publish] Prepared audio not found for key "${preparedAudioKey}", downloading from source.`);
    }
  }

  const audioBuffer = await fetchRemoteAudioBuffer(audioUrl);
  const artworkBuffer = await loadArtworkBuffer(metadata.thumbnail, {
    category: metadata.category,
    album: metadata.album,
  });

  const embeddedResult = await prepareAudioForOutput(
    audioBuffer,
    {
      title: metadata.title,
      artist: metadata.speaker,
      album: metadata.album,
      year: metadata.year,
      genre: metadata.genre,
      category: metadata.category,
    },
    artworkBuffer,
  );

  // Persist so Captivate can reuse the same tagged file (avoids a second download).
  let preparedAudioPath = null;
  if (preparedAudioKey) {
    await savePreparedAudio(preparedAudioKey, embeddedResult.audioBuffer);
    preparedAudioPath = getPreparedAudioPath(preparedAudioKey);
  }

  return {
    audioBuffer: embeddedResult.audioBuffer,
    bitrate: embeddedResult.bitrate,
    preparedAudioPath,
  };
};

/**
 * Resolve a local MP3 path for Captivate. Prefer prepared/tagged audio so we never
 * re-fetch a source URL that may 404 after Process already succeeded.
 */
const resolvePodcastAudioPath = async ({
  sharedPreparedAudioPath,
  preparedAudioKey,
  audioUrl,
  metadata,
}) => {
  if (sharedPreparedAudioPath) {
    try {
      await fs.access(sharedPreparedAudioPath);
      return sharedPreparedAudioPath;
    } catch {
      console.log(
        `[Podcast] Shared prepared path missing (${sharedPreparedAudioPath}); trying prepared key / download.`,
      );
    }
  }

  if (preparedAudioKey) {
    try {
      const candidate = getPreparedAudioPath(preparedAudioKey);
      await fs.access(candidate);
      console.log(`[Podcast] Using prepared audio for Captivate: ${candidate}`);
      return candidate;
    } catch {
      console.log(
        `[Podcast] Prepared audio not found for key "${preparedAudioKey}"; downloading source for Captivate.`,
      );
    }
  }

  // Last resort — same download stack as Process/Dropbox (MEGA-aware, Referer headers).
  const tagged = await resolveTaggedAudio({ audioUrl, metadata, preparedAudioKey });
  if (tagged.preparedAudioPath) {
    return tagged.preparedAudioPath;
  }

  const tempDir = resolveFromRoot("data", "temp");
  await fs.mkdir(tempDir, { recursive: true });
  const tempPath = path.join(tempDir, `captivate-${sanitizeSlug(metadata.title)}-${Date.now()}.mp3`);
  await fs.writeFile(tempPath, tagged.audioBuffer);
  return tempPath;
};

const executeSinglePublish = async ({
  reviewItemId,
  metadata,
  audioUrl,
  preparedAudioKey,
  destinations,
  cloudDriveConfig,
  podcastFeedConfig,
  configPath,
  replaceExisting = false,
}) => {
  const records = [];
  let sharedPreparedAudioPath = null;

  if (replaceExisting && destinations.podcastEnabled) {
    const captivateReady = await validateCaptivateRuntime(configPath);
    if (!captivateReady.credentialsValidated) {
      throw new Error("Captivate is not signed in, so the old audio cannot be removed.");
    }
  }

  const publishCloud = async () => {
    if (!destinations.cloudDriveEnabled) return;
    const cloudJobId = `${createJobId()}_cloud`;
    const cloudJob = createCloudJobPayload({
      jobId: cloudJobId,
      reviewItemId,
      metadata,
      audioUrl,
      cloudDriveConfig,
    });
    const cloudJobPath = resolveFromRoot("data", "publish-jobs", `${cloudJobId}.json`);
    const cloudResultPath = resolveFromRoot("data", "publish-results", `${cloudJobId}.result.json`);
    await writeJson(cloudJobPath, cloudJob);

    let uploadResult = null;
    let uploadErrorMessage = null;
    let audioDuration = "";
    let uploadedFileSize = 0;
    let uploadedBitrate = AUDIO_OUTPUT_BITRATE_KBPS;

    // Check if Dropbox credentials are available (either from .env or browser config)
    const dropboxEnvConfig = getDropboxRuntimeConfig();
    const hasCredentials = dropboxEnvConfig.configured || cloudDriveConfig.accessToken;

    // Perform actual Dropbox upload if credentials are provided
    if (hasCredentials) {
      try {
        console.log(`[Cloud Drive] Starting Dropbox upload for: ${metadata.title}`);
        
        // Use .env credentials if available, otherwise use passed credentials
        const accessToken = dropboxEnvConfig.configured
          ? await resolveDropboxAccessToken()
          : await resolveDropboxAccessToken(cloudDriveConfig.accessToken);
        const targetFolder = cloudDriveConfig?.archiveFolder || dropboxEnvConfig.uploadFolder;
        
        console.log(`[Cloud Drive] Using credentials from: ${dropboxEnvConfig.configured ? '.env file' : 'browser config'}`);
        if (dropboxEnvConfig.usesRefreshToken) {
          console.log("[Cloud Drive] Dropbox access token refreshed from refresh token.");
        }
        
        const taggedAudio = await resolveTaggedAudio({ audioUrl, metadata, preparedAudioKey });
        const taggedAudioBuffer = taggedAudio.audioBuffer;
        const detectedBitrate = taggedAudio.bitrate ?? AUDIO_OUTPUT_BITRATE_KBPS;
        uploadedBitrate = detectedBitrate;
        uploadedFileSize = taggedAudioBuffer.length;
        if (taggedAudio.preparedAudioPath) {
          sharedPreparedAudioPath = taggedAudio.preparedAudioPath;
        }
        
        console.log(`[Cloud Drive] Detected bitrate: ${detectedBitrate || 'unknown'} kbps`);

        // Extract duration from the prepared audio
        const detectedDuration = await getDurationFromBuffer(taggedAudioBuffer);
        if (detectedDuration) {
          audioDuration = detectedDuration;
          console.log(`[Cloud Drive] Detected duration: ${audioDuration}`);
        }

        // Save tagged audio to temp file
        const tempDir = resolveFromRoot("data", "temp");
        await fs.mkdir(tempDir, { recursive: true });
        const outputFileName = buildOutputAudioFileName(metadata.title);
        const previousFileName = metadata.replaceMatchTitle
          ? buildOutputAudioFileName(metadata.replaceMatchTitle)
          : "";
        const tempFilePath = path.join(tempDir, outputFileName);
        await fs.writeFile(tempFilePath, taggedAudioBuffer);

        try {
          if (replaceExisting && previousFileName && previousFileName !== outputFileName) {
            await deleteDropboxFile({
              accessToken,
              targetFolder,
              fileName: previousFileName,
            });
          }
          // Upload to Dropbox
          uploadResult = await uploadToDropbox({
            audioFilePath: tempFilePath,
            accessToken: accessToken,
            targetFolder: targetFolder,
            fileName: outputFileName,
            mode: replaceExisting ? "overwrite" : "add",
          });

          // Add bitrate info to upload result
          if (detectedBitrate) {
            uploadResult.bitrate = detectedBitrate;
            uploadedBitrate = detectedBitrate;
          }
          if (uploadResult.fileSize) {
            uploadedFileSize = uploadResult.fileSize;
          }

          console.log(`[Cloud Drive] Upload successful: ${uploadResult.fileShareLink}`);

          // Mirror the same tagged file into MEGA S4 (Hilal / Khatani folders).
          const s4Folder = s4FolderForPublish({
            isKhatani: String(reviewItemId).endsWith("-khatani"),
            archiveFolder: targetFolder,
          });
          const s4Result = await mirrorTaggedAudioToS4({
            audioFilePath: tempFilePath,
            folder: s4Folder,
            fileName: outputFileName,
            replaceExisting,
            previousFileName,
          });
          if (s4Result?.key) {
            uploadResult.s4Key = s4Result.key;
            uploadResult.s4Bucket = s4Result.bucket;
            console.log(`[Cloud Drive] S4 mirror: s3://${s4Result.bucket}/${s4Result.key}`);
          } else if (s4Result?.error) {
            uploadResult.s4Error = s4Result.error;
          }
        } finally {
          // Always clean up temp file — even if upload failed
          await fs.unlink(tempFilePath).catch(() => {});
        }
      } catch (error) {
        console.error(`[Cloud Drive] Upload failed: ${error.message}`);
        uploadErrorMessage = error.message;
      }
    }

    const cloudResult = createCloudResultPayload({ 
      job: cloudJob, 
      resultPath: cloudResultPath,
      uploadResult,
      duration: audioDuration,
    });
    if (!uploadResult && uploadErrorMessage) {
      cloudResult.archive.uploadError = uploadErrorMessage;
    }
    await writeJson(cloudResultPath, cloudResult);

    records.push(
      toPublishedRecord({
        result: cloudResult,
        metadata,
        audioUrl,
        destination: "cloudDrive",
        provider: cloudDriveConfig.provider || "Cloud Drive",
        targetLabel: cloudDriveConfig.archiveFolder || "Archive Folder",
        targetUrl: uploadResult?.fileShareLink || uploadResult?.folderShareLink || cloudDriveConfig.shareUrl || "",
        reviewItemId,
        jobFilePath: path.relative(resolveFromRoot(), cloudJobPath).replaceAll("\\", "/"),
        resultFilePath: path.relative(resolveFromRoot(), cloudResultPath).replaceAll("\\", "/"),
        // Attach audio stats directly so sheets logger doesn't need to re-read the result file
        archiveData: {
          fileSize: uploadedFileSize || 0,
          bitrate: uploadedBitrate || AUDIO_OUTPUT_BITRATE_KBPS,
          duration: audioDuration,
          fileShareLink: uploadResult?.fileShareLink || null,
        },
      }),
    );
  };

  if (!replaceExisting) await publishCloud();

  if (destinations.podcastEnabled) {
    try {
      const podcastPreparedPath = await resolvePodcastAudioPath({
        sharedPreparedAudioPath,
        preparedAudioKey,
        audioUrl,
        metadata,
      });

      const captivateRuntimeStatus = await validateCaptivateRuntime(configPath);
      if (replaceExisting && !captivateRuntimeStatus.credentialsValidated) {
        throw new Error("Captivate is not signed in, so the old audio cannot be removed.");
      }
      const podcastJobId = `${createJobId()}_${sanitizeSlug(metadata.title)}`;
      const podcastJob = createPodcastJobPayload({
        jobId: podcastJobId,
        reviewItemId,
        metadata,
        audioUrl,
        preparedAudioPath: podcastPreparedPath,
        replaceExisting,
      });
      const podcastJobPath = resolveFromRoot("data", "publish-jobs", `${podcastJobId}.json`);
      await writeJson(podcastJobPath, podcastJob);
      console.log(
        `[Podcast] Captivate job ${podcastJobId} audio=${podcastPreparedPath || "(none)"} source=${audioUrl || "(none)"}`,
      );
      const publishSummary = await runPublishJob({
        jobPath: podcastJobPath,
        configPath,
        live: Boolean(captivateRuntimeStatus.credentialsValidated),
      });

      records.push(
        toPublishedRecord({
          result: publishSummary.resultPayload,
          metadata,
          audioUrl,
          destination: "podcast",
          provider: podcastFeedConfig.provider || "Podcast",
          targetLabel: publishSummary.routeId,
          targetUrl: publishSummary.feedUrl,
          reviewItemId,
          routeId: publishSummary.routeId,
          jobFilePath: path.relative(resolveFromRoot(), podcastJobPath).replaceAll("\\", "/"),
          resultFilePath: path.relative(resolveFromRoot(), publishSummary.resultPath).replaceAll("\\", "/"),
        }),
      );
    } catch (podcastError) {
      console.error(
        `[Podcast] Captivate publish failed: ${podcastError.message} | source=${audioUrl || "(none)"} | key=${preparedAudioKey || "(none)"}`,
      );
      // Push a failed record so the UI can show the error and allow retry
      records.push({
        id: `podcast-failed-${Date.now()}`,
        reviewItemId,
        destination: "podcast",
        status: "failed",
        title: metadata.title,
        speaker: metadata.speaker,
        album: metadata.album,
        category: metadata.category,
        year: metadata.year,
        genre: metadata.genre,
        audioUrl,
        thumbnail: metadata.thumbnail,
        provider: podcastFeedConfig.provider || "Podcast",
        targetLabel: "",
        targetUrl: "",
        routeId: null,
        jobFilePath: null,
        resultFilePath: null,
        archiveData: null,
        errorMessage: podcastError.message,
        createdAt: getTimestamp(),
        publishedAt: null,
      });
    }
  }

  const podcastFailed = records.some((record) => record.destination === "podcast" && record.status === "failed");
  if (replaceExisting && !podcastFailed) await publishCloud();

  return records;
};

export const executeLocalPublish = async (params) => {
  // Only the review id decides the feed. Matching on the speaker name would send
  // the Hilal half of a dual publish to Khatani whenever the speaker is
  // "Moulana A.S Khatani" (e.g. Hilal Morning Discourses).
  const isKhataniRequest = String(params.reviewItemId).endsWith("-khatani");

  if (isKhataniRequest) {
    console.log(`[Publish Routing] Khatani request detected. Executing publish with Khatani configurations.`);
    const khataniFolder =
      normalizeDropboxFolderPath(process.env.DROPBOX_UPLOAD_FOLDER_KHATANI) || "/Khatani";
    console.log(`[Publish Routing] Dropbox target folder: ${khataniFolder}`);
    const khataniCloudDriveConfig = {
      ...params.cloudDriveConfig,
      archiveFolder: khataniFolder,
    };
    
    const khataniParams = {
      ...params,
      cloudDriveConfig: khataniCloudDriveConfig,
      configPath: resolveFromRoot("config", "khatani-publishing.json"),
    };
    
    return await executeSinglePublish(khataniParams);
  }

  // Normal Hilal request — ensure folder is set from env
  const hilalFolder =
    normalizeDropboxFolderPath(process.env.DROPBOX_UPLOAD_FOLDER_HILAL) || "/iHilal";
  console.log(`[Dual Publish] Hilal request. Dropbox target folder: ${hilalFolder}`);
  const hilalCloudDriveConfig = {
    ...params.cloudDriveConfig,
    archiveFolder: hilalFolder,
  };

  return await executeSinglePublish({ ...params, cloudDriveConfig: hilalCloudDriveConfig });
};
