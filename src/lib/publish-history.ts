import type { PendingMetadataDraft } from "@/components/dashboard/PendingMetadataDialog";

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
  if (typeof window === "undefined") {
    return [] as PublishRecord[];
  }

  const storedValue = window.localStorage.getItem(PUBLISH_HISTORY_STORAGE_KEY);
  if (!storedValue) {
    return [] as PublishRecord[];
  }

  try {
    return (JSON.parse(storedValue) as PublishRecord[]).map((record) => ({
      ...record,
      status: record.status ?? "published",
    }));
  } catch {
    return [] as PublishRecord[];
  }
};

export const persistPublishHistory = (records: PublishRecord[]) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(PUBLISH_HISTORY_STORAGE_KEY, JSON.stringify(records));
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
