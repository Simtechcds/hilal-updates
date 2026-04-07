export type CloudDriveConfig = {
  provider: string;
  shareUrl: string;
  archiveFolder: string;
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
  provider: "MEGA",
  shareUrl: "https://mega.nz/folder/pgdylAqC#rDkFm-2q47L3LZujtOkw1w",
  archiveFolder: "/Masjid Audio Archive",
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
  if (typeof window === "undefined") {
    return fallbackValue;
  }

  const storedValue = window.localStorage.getItem(storageKey);
  if (!storedValue) {
    return fallbackValue;
  }

  try {
    const parsed = JSON.parse(storedValue) as Record<string, unknown>;
    const fallbackEntries = Object.entries(fallbackValue as Record<string, unknown>);

    return Object.fromEntries(
      fallbackEntries.map(([key, fallback]) => {
        const stored = parsed[key];
        return [key, stored === undefined || stored === null || stored === "" ? fallback : stored];
      }),
    ) as T;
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
