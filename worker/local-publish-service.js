import path from "node:path";
import fs from "node:fs/promises";
import { runPublishJob } from "./captivate/run.js";
import { validateCaptivateRuntime } from "./captivate/runtime.js";
import { getTimestamp, resolveFromRoot, writeJson } from "./captivate/shared.js";
import { uploadToMega } from "./mega-upload-service.js";
import { embedMetadataIntoAudio } from "./embed-metadata-service.js";
import { getMegaRuntimeConfig } from "./mega-runtime.js";

const sanitizeSlug = (value) =>
  String(value ?? "audio")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "audio";

const createJobId = () => `pub_${Date.now()}`;

const createPodcastJobPayload = ({ jobId, reviewItemId, metadata, audioUrl }) => ({
  jobId,
  status: "queued",
  createdAt: getTimestamp(),
  approvedAt: getTimestamp(),
  sourceItem: {
    id: reviewItemId,
    source: "Review Queue",
    audioUrl: audioUrl ?? "",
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
    source: "Review Queue",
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
  status: "published",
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

export const executeLocalPublish = async ({
  reviewItemId,
  metadata,
  audioUrl,
  destinations,
  cloudDriveConfig,
  podcastFeedConfig,
}) => {
  const records = [];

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

    // Check if MEGA credentials are available (either from .env or browser config)
    const megaEnvConfig = getMegaRuntimeConfig();
    const hasCredentials = megaEnvConfig.configured || (cloudDriveConfig.email && cloudDriveConfig.password);

    // Perform actual MEGA upload if credentials are provided
    if (hasCredentials) {
      try {
        console.log(`[Cloud Drive] Starting MEGA upload for: ${metadata.title}`);
        
        // Use .env credentials if available, otherwise use passed credentials
        const email = megaEnvConfig.configured ? megaEnvConfig.email : cloudDriveConfig.email;
        const password = megaEnvConfig.configured ? megaEnvConfig.password : cloudDriveConfig.password;
        const targetFolder = megaEnvConfig.configured ? megaEnvConfig.uploadFolder : cloudDriveConfig.archiveFolder;
        const expectedShareUrl = megaEnvConfig.configured ? megaEnvConfig.shareUrl : cloudDriveConfig.shareUrl;
        
        console.log(`[Cloud Drive] Using credentials from: ${megaEnvConfig.configured ? '.env file' : 'browser config'}`);
        
        // Download audio file
        const audioResponse = await fetch(audioUrl);
        if (!audioResponse.ok) {
          throw new Error(`Failed to download audio: ${audioResponse.statusText}`);
        }
        const audioBuffer = Buffer.from(await audioResponse.arrayBuffer());
        
        // Download artwork if available
        let artworkBuffer = null;
        if (metadata.thumbnail) {
          try {
            const artworkResponse = await fetch(metadata.thumbnail);
            if (artworkResponse.ok) {
              artworkBuffer = Buffer.from(await artworkResponse.arrayBuffer());
            }
          } catch (error) {
            console.warn(`[Cloud Drive] Could not download artwork: ${error.message}`);
          }
        }

        // Embed metadata into audio
        const embeddedResult = await embedMetadataIntoAudio(audioBuffer, {
          title: metadata.title,
          artist: metadata.speaker,
          album: metadata.album,
          year: metadata.year,
          genre: metadata.genre,
          category: metadata.category,
        }, artworkBuffer);

        const taggedAudioBuffer = embeddedResult.audioBuffer;
        const detectedBitrate = embeddedResult.bitrate;
        
        console.log(`[Cloud Drive] Detected bitrate: ${detectedBitrate || 'unknown'} kbps`);

        // Save tagged audio to temp file
        const tempDir = resolveFromRoot("data", "temp");
        await fs.mkdir(tempDir, { recursive: true });
        const sanitizedTitle = sanitizeSlug(metadata.title);
        const tempFilePath = path.join(tempDir, `${sanitizedTitle}.mp3`);
        await fs.writeFile(tempFilePath, taggedAudioBuffer);

        // Upload to MEGA
        uploadResult = await uploadToMega({
          audioFilePath: tempFilePath,
          email: email,
          password: password,
          targetFolder: targetFolder,
          fileName: `${sanitizedTitle}.mp3`,
          expectedShareUrl: expectedShareUrl,
        });
        
        // Add bitrate info to upload result
        if (detectedBitrate) {
          uploadResult.bitrate = detectedBitrate;
        }

        // Clean up temp file
        await fs.unlink(tempFilePath);

        console.log(`[Cloud Drive] Upload successful: ${uploadResult.shareLink}`);
      } catch (error) {
        console.error(`[Cloud Drive] Upload failed: ${error.message}`);
        // Continue with result creation even if upload fails
      }
    }

    const cloudResult = createCloudResultPayload({ 
      job: cloudJob, 
      resultPath: cloudResultPath,
      uploadResult,
    });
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
    const captivateRuntimeStatus = await validateCaptivateRuntime();
    const podcastJobId = `${createJobId()}_${sanitizeSlug(metadata.title)}`;
    const podcastJob = createPodcastJobPayload({
      jobId: podcastJobId,
      reviewItemId,
      metadata,
      audioUrl,
    });
    const podcastJobPath = resolveFromRoot("data", "publish-jobs", `${podcastJobId}.json`);
    await writeJson(podcastJobPath, podcastJob);
    const publishSummary = await runPublishJob({
      jobPath: podcastJobPath,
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
