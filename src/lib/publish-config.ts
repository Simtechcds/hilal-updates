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
  userId: string;
  apiKey: string;
};

export const PUBLISH_CONFIG_STORAGE_KEYS = {
  cloudDrive: "hilal-settings-cloud-drive",
  podcastFeed: "hilal-settings-podcast-feed",
} as const;

export const defaultCloudDriveConfig: CloudDriveConfig = {
  provider: "MEGA",
  shareUrl: "https://mega.nz/folder/pgdylAqC#rDkFm-2q47L3LZujtOkw1w",
  archiveFolder: "/Masjid Audio Archive",
};

export const defaultPodcastFeedConfig: PodcastFeedConfig = {
  provider: "Captivate",
  feedUrl: "https://masjidalhilal.com/feed",
  websiteUrl: "https://masjidalhilal.com",
  author: "Masjid Al Hilal",
  userId: "",
  apiKey: "",
};

export const readStoredPublishConfig = <T,>(storageKey: string, fallbackValue: T) => {
  if (typeof window === "undefined") {
    return fallbackValue;
  }

  const storedValue = window.localStorage.getItem(storageKey);
  if (!storedValue) {
    return fallbackValue;
  }

  try {
    return JSON.parse(storedValue) as T;
  } catch {
    return fallbackValue;
  }
};

export const persistStoredPublishConfig = <T,>(storageKey: string, value: T) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(storageKey, JSON.stringify(value));
};
