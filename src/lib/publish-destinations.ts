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
  if (typeof window === "undefined") {
    return defaultPublishDestinationSettings;
  }

  const storedValue = window.localStorage.getItem(PUBLISH_DESTINATIONS_STORAGE_KEY);
  if (!storedValue) {
    return defaultPublishDestinationSettings;
  }

  try {
    return {
      ...defaultPublishDestinationSettings,
      ...(JSON.parse(storedValue) as Partial<PublishDestinationSettings>),
    };
  } catch {
    return defaultPublishDestinationSettings;
  }
};

export const persistPublishDestinationSettings = (value: PublishDestinationSettings) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(PUBLISH_DESTINATIONS_STORAGE_KEY, JSON.stringify(value));
  window.dispatchEvent(new CustomEvent(PUBLISH_DESTINATIONS_EVENT, { detail: value }));
};
