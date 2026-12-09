import { safeStorage } from "@/lib/safe-storage";
import { IHILAL_SITE_URL } from "@/lib/site";

export type CloudDriveConfig = {
  provider: string;
  shareUrl: string;
  archiveFolder: string;
};

export type PodcastFeedConfig = {
  provider: string;
  feedUrl: string;
  websiteUrl: string;
  author: string;
};

export const PUBLISH_CONFIG_STORAGE_KEYS = {
  cloudDrive: "hilal-settings-cloud-drive",
  podcastFeed: "hilal-settings-podcast-feed",
} as const;

export const defaultCloudDriveConfig: CloudDriveConfig = {
  provider: "Dropbox",
  shareUrl: "",
  archiveFolder: "/iHilal",
};

export const defaultPodcastFeedConfig: PodcastFeedConfig = {
  provider: "Captivate",
  feedUrl: "https://feeds.captivate.fm/miscellaneous/",
  websiteUrl: IHILAL_SITE_URL,
  author: "Musjid Al Hilal",
};

const sanitizeCloudDriveConfig = (value: Record<string, unknown>): CloudDriveConfig => ({
  provider:
    typeof value.provider === "string" && value.provider.trim().length > 0
      ? value.provider
      : defaultCloudDriveConfig.provider,
  shareUrl: typeof value.shareUrl === "string" ? value.shareUrl : defaultCloudDriveConfig.shareUrl,
  archiveFolder:
    typeof value.archiveFolder === "string" && value.archiveFolder.trim().length > 0
      ? value.archiveFolder
      : defaultCloudDriveConfig.archiveFolder,
});

export const readStoredPublishConfig = <T,>(storageKey: string, fallbackValue: T) => {
  const parsed = safeStorage.getJSON(storageKey, null as Record<string, unknown> | null);
  if (!parsed) {
    return fallbackValue;
  }

  if (storageKey === PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive) {
    return sanitizeCloudDriveConfig(parsed) as T;
  }

  const fallbackEntries = Object.entries(fallbackValue as Record<string, unknown>);

  return Object.fromEntries(
    fallbackEntries.map(([key, fallback]) => {
      const stored = parsed[key];
      return [key, stored === undefined || stored === null || stored === "" ? fallback : stored];
    }),
  ) as T;
};

export const persistStoredPublishConfig = <T,>(storageKey: string, value: T) => {
  if (storageKey === PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive) {
    safeStorage.setJSON(storageKey, sanitizeCloudDriveConfig(value as Record<string, unknown>));
    return;
  }

  safeStorage.setJSON(storageKey, value);
};
