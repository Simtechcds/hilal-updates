import { safeStorage } from "@/lib/safe-storage";

export type CloudDriveConfig = {
  provider: string;
  shareUrl: string;
  archiveFolder: string;
  accessToken: string;
  email: string;
  password: string;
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
  accessToken: "",
  email: "",
  password: "",
};

export const defaultPodcastFeedConfig: PodcastFeedConfig = {
  provider: "Captivate",
  feedUrl: "https://feeds.captivate.fm/miscellaneous/",
  websiteUrl: "https://www.ihilal.durban",
  author: "Musjid Al Hilal",
};

export const readStoredPublishConfig = <T,>(storageKey: string, fallbackValue: T) => {
  const parsed = safeStorage.getJSON(storageKey, null as Record<string, unknown> | null);
  if (!parsed) {
    return fallbackValue;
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
  safeStorage.setJSON(storageKey, value);
};
