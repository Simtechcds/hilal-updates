import path from "node:path";
import fs from "node:fs/promises";
import { runPublishJob } from "./captivate/run.js";
import { validateCaptivateRuntime } from "./captivate/runtime.js";
import { getTimestamp, resolveFromRoot, writeJson, readJson } from "./captivate/shared.js";
import { uploadToDropbox } from "./dropbox-upload-service.js";
import { prepareAudioForOutput } from "./prepare-audio-for-output.js";
import { getDropboxRuntimeConfig, resolveDropboxAccessToken } from "./dropbox-runtime.js";
import { loadArtworkBuffer } from "./load-artwork-buffer.js";
import { fetchRemoteAudioBuffer } from "./fetch-remote-audio.js";
import { readPreparedAudio, getPreparedAudioPath } from "./prepared-audio-store.js";
import { AUDIO_OUTPUT_BITRATE_KBPS } from "./audio-output-config.js";

const sanitizeSlug = (value) =>
  String(value ?? "audio")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "audio";

const createJobId = () => `pub_${Date.now()}`;

const createPodcastJobPayload = ({ jobId, reviewItemId, metadata, audioUrl, preparedAudioPath }) => ({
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
  },
  publishing: {
    provider: "captivate",
    publishMode: "immediate",
    episodeStatus: "draft",
    shouldTagAudioBeforeUpload: true,
    shouldEmbedArtwork: true,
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

const createCloudResultPayload = ({ job, resultPath, uploadResult }) => ({
  jobId: job.jobId,
  status: uploadResult ? "published" : "failed",
  publishedAt: getTimestamp(),
  provider: job.archive.provider,
  destination: "cloudDrive",
  archive: {
    targetUrl: uploadResult?.folderShareLink || job.archive.shareUrl,
    targetLabel: job.archive.archiveFolder,
    fileName: uploadResult?.fileName,
    fileSize: uploadResult?.fileSize,
    fileShareLink: uploadResult?.fileShareLink,
    uploadedAt: uploadResult?.uploadedAt,
    locationVerified: uploadResult?.locationVerified,
    bitrate: uploadResult?.bitrate,
    uploadError: uploadResult ? undefined : "Dropbox upload did not complete.",
  },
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
  createdAt: result.publishedAt,
  publishedAt: result.publishedAt,
});

const resolveTaggedAudio = async ({ audioUrl, metadata, preparedAudioKey }) => {
  if (preparedAudioKey) {
    const audioBuffer = await readPreparedAudio(preparedAudioKey);
    return {
      audioBuffer,
      bitrate: AUDIO_OUTPUT_BITRATE_KBPS,
      preparedAudioPath: getPreparedAudioPath(preparedAudioKey),
    };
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

  return {
    audioBuffer: embeddedResult.audioBuffer,
    bitrate: embeddedResult.bitrate,
    preparedAudioPath: null,
  };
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
}) => {
  const records = [];
  let sharedPreparedAudioPath = preparedAudioKey ? getPreparedAudioPath(preparedAudioKey) : null;

  if (destinations.cloudDriveEnabled) {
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
        const detectedBitrate = taggedAudio.bitrate;
        if (taggedAudio.preparedAudioPath) {
          sharedPreparedAudioPath = taggedAudio.preparedAudioPath;
        }
        
        console.log(`[Cloud Drive] Detected bitrate: ${detectedBitrate || 'unknown'} kbps`);

        // Save tagged audio to temp file
        const tempDir = resolveFromRoot("data", "temp");
        await fs.mkdir(tempDir, { recursive: true });
        const sanitizedTitle = sanitizeSlug(metadata.title);
        const tempFilePath = path.join(tempDir, `${sanitizedTitle}.mp3`);
        await fs.writeFile(tempFilePath, taggedAudioBuffer);

        // Upload to Dropbox
        uploadResult = await uploadToDropbox({
          audioFilePath: tempFilePath,
          accessToken: accessToken,
          targetFolder: targetFolder,
          fileName: `${sanitizedTitle}.mp3`,
        });
        
        // Add bitrate info to upload result
        if (detectedBitrate) {
          uploadResult.bitrate = detectedBitrate;
        }

        // Clean up temp file
        await fs.unlink(tempFilePath);

        console.log(`[Cloud Drive] Upload successful: ${uploadResult.fileShareLink}`);
      } catch (error) {
        console.error(`[Cloud Drive] Upload failed: ${error.message}`);
        uploadErrorMessage = error.message;
      }
    }

    const cloudResult = createCloudResultPayload({ 
      job: cloudJob, 
      resultPath: cloudResultPath,
      uploadResult,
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
      }),
    );
  }

  if (destinations.podcastEnabled) {
    const captivateRuntimeStatus = await validateCaptivateRuntime(configPath);
    const podcastJobId = `${createJobId()}_${sanitizeSlug(metadata.title)}`;
    const podcastJob = createPodcastJobPayload({
      jobId: podcastJobId,
      reviewItemId,
      metadata,
      audioUrl,
      preparedAudioPath: sharedPreparedAudioPath,
    });
    const podcastJobPath = resolveFromRoot("data", "publish-jobs", `${podcastJobId}.json`);
    await writeJson(podcastJobPath, podcastJob);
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
  }

  return records;
};

export const executeLocalPublish = async (params) => {
  const { metadata } = params;
  const speakerLower = String(metadata.speaker || "").trim().toLowerCase();
  const isKhatani = speakerLower.includes("khatani");
  
  const records = await executeSinglePublish(params);
  
  if (isKhatani) {
    try {
      const khataniJsonPath = resolveFromRoot("public", "audio", "khatani_json.json");
      const khataniJson = await readJson(khataniJsonPath);
      const metaCat = String(metadata.category || "").trim().toLowerCase();
      const metaAlb = String(metadata.album || "").trim().toLowerCase();
      const khataniMatch = khataniJson.find(k => {
        const c = String(k.Category || "").trim().toLowerCase();
        const a = String(k.Albums || "").trim().toLowerCase();
        return (c && c === metaCat) || (a && a === metaAlb);
      });
      
      if (khataniMatch) {
        console.log(`[Dual Publish] Khatani speaker detected. Executing secondary publish for category: ${khataniMatch.Category}`);
        
        const khataniMetadata = {
          ...metadata,
          album: khataniMatch.Albums,
          category: khataniMatch.Category,
        };
        
        const khataniCloudDriveConfig = {
          ...params.cloudDriveConfig,
          archiveFolder: process.env.DROPBOX_UPLOAD_FOLDER_KHATANI || "/Khatani Updates",
        };
        
        const khataniParams = {
          ...params,
          preparedAudioKey: null, // Force re-tagging with Khatani metadata instead of reusing Hilal's
          metadata: khataniMetadata,
          cloudDriveConfig: khataniCloudDriveConfig,
          configPath: resolveFromRoot("config", "khatani-publishing.json"),
        };
        
        const khataniRecords = await executeSinglePublish(khataniParams);
        records.push(...khataniRecords);
      } else {
        console.warn(`[Dual Publish] Khatani speaker detected but no mapping found in khatani_json for category: ${metadata.category}`);
      }
    } catch (err) {
      console.error("[Dual Publish] Failed to execute secondary Khatani publish:", err);
    }
  }
  
  return records;
};
