import { safeStorage } from "@/lib/safe-storage";

export type PublishDestinationSettings = {
  cloudDriveEnabled: boolean;
  podcastEnabled: boolean;
};

export const PUBLISH_DESTINATIONS_STORAGE_KEY = "hilal-settings-publish-destinations";
export const PUBLISH_DESTINATIONS_EVENT = "hilal-publish-destinations-changed";

export const defaultPublishDestinationSettings: PublishDestinationSettings = {
  cloudDriveEnabled: false,
  podcastEnabled: false,
};

export const readPublishDestinationSettings = () => {
  const parsed = safeStorage.getJSON<Partial<PublishDestinationSettings> | null>(
    PUBLISH_DESTINATIONS_STORAGE_KEY,
    null,
  );

  if (!parsed) {
    return defaultPublishDestinationSettings;
  }

  return {
    ...defaultPublishDestinationSettings,
    ...parsed,
  };
};

export const persistPublishDestinationSettings = (value: PublishDestinationSettings) => {
  if (!safeStorage.setJSON(PUBLISH_DESTINATIONS_STORAGE_KEY, value)) {
    return;
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(PUBLISH_DESTINATIONS_EVENT, { detail: value }));
  }
};
