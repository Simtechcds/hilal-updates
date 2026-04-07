import path from "node:path";
import { runPublishJob } from "./captivate/run.js";
import { validateCaptivateRuntime } from "./captivate/runtime.js";
import { getTimestamp, resolveFromRoot, writeJson } from "./captivate/shared.js";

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

const createCloudResultPayload = ({ job, resultPath }) => ({
  jobId: job.jobId,
  status: "published",
  publishedAt: getTimestamp(),
  provider: job.archive.provider,
  destination: "cloudDrive",
  archive: {
    targetUrl: job.archive.shareUrl,
    targetLabel: job.archive.archiveFolder,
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
    const cloudResult = createCloudResultPayload({ job: cloudJob, resultPath: cloudResultPath });
    await writeJson(cloudResultPath, cloudResult);

    records.push(
      toPublishedRecord({
        result: cloudResult,
        metadata,
        audioUrl,
        destination: "cloudDrive",
        provider: cloudDriveConfig.provider || "Cloud Drive",
        targetLabel: cloudDriveConfig.archiveFolder || "Archive Folder",
        targetUrl: cloudDriveConfig.shareUrl || "",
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
