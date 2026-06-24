import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";
import { invalidateSpeakerRegistry } from "@/lib/speaker-registry-cache";
import { safeStorage } from "@/lib/safe-storage";

export type PublishDestination = "cloudDrive" | "podcast";
export type PublishStatus = "queued" | "dry-run" | "published" | "failed";

export type PublishRecord = {
  id: string;
  reviewItemId: string;
  destination: PublishDestination;
  status: PublishStatus;
  title: string;
  speaker: string;
  album: string;
  category: string;
  year: string;
  genre: string;
  audioUrl?: string;
  thumbnail?: string;
  provider: string;
  targetLabel: string;
  targetUrl: string;
  routeId?: string;
  jobFilePath?: string;
  resultFilePath?: string;
  errorMessage?: string;
  createdAt: string;
  publishedAt: string;
};

export const PUBLISH_HISTORY_STORAGE_KEY = "hilal-publish-history";

export const readPublishHistory = () => {
  return safeStorage.getJSON(PUBLISH_HISTORY_STORAGE_KEY, [] as PublishRecord[]).map((record) => ({
    ...record,
    status: record.status ?? "published",
  }));
};

export const persistPublishHistory = (records: PublishRecord[]) => {
  if (!safeStorage.setJSON(PUBLISH_HISTORY_STORAGE_KEY, records)) {
    return;
  }

  invalidateSpeakerRegistry();
};

export const createPublishRecord = ({
  destination,
  reviewItemId,
  metadata,
  audioUrl,
  provider,
  targetLabel,
  targetUrl,
  routeId,
  jobFilePath,
  resultFilePath,
  status,
  errorMessage,
}: {
  destination: PublishDestination;
  reviewItemId: string;
  metadata: PendingMetadataDraft;
  audioUrl?: string;
  provider: string;
  targetLabel: string;
  targetUrl: string;
  routeId?: string;
  jobFilePath?: string;
  resultFilePath?: string;
  status?: PublishStatus;
  errorMessage?: string;
}) => {
  const timestamp = new Date().toISOString();

  return {
    id: `${destination}-${reviewItemId}-${Date.now()}`,
    reviewItemId,
    destination,
    status: status ?? ("published" as const),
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
    errorMessage,
    createdAt: timestamp,
    publishedAt: timestamp,
  };
};
