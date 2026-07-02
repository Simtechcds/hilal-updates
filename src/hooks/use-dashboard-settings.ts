import { useCallback, useEffect, useState } from "react";
import {
  AUTOMATION_SETTINGS_EVENT,
  AUTOMATION_SETTINGS_STORAGE_KEY,
  defaultAutomationSettings,
  persistAutomationSettings,
  readAutomationSettings,
  type AutomationSettings,
} from "@/lib/automation-settings";
import {
  defaultCloudDriveConfig,
  defaultPodcastFeedConfig,
  PUBLISH_CONFIG_STORAGE_KEYS,
  readStoredPublishConfig,
  type CloudDriveConfig,
  type PodcastFeedConfig,
} from "@/lib/publish-config";
import {
  defaultPublishDestinationSettings,
  PUBLISH_DESTINATIONS_EVENT,
  PUBLISH_DESTINATIONS_STORAGE_KEY,
  persistPublishDestinationSettings,
  readPublishDestinationSettings,
  type PublishDestinationSettings,
} from "@/lib/publish-destinations";
import {
  persistPublishHistory,
  PUBLISH_HISTORY_STORAGE_KEY,
  readPublishHistory,
  type PublishRecord,
} from "@/lib/publish-history";
import type { ReviewQueueItem } from "@/lib/queue-workflow";
import { persistReviewQueue, readReviewQueue } from "@/lib/review-queue";

/** Keys that, when changed in another tab, require a state refresh. */
const WATCHED_STORAGE_KEYS = new Set([
  PUBLISH_DESTINATIONS_STORAGE_KEY,
  PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive,
  PUBLISH_CONFIG_STORAGE_KEYS.podcastFeed,
  PUBLISH_HISTORY_STORAGE_KEY,
  AUTOMATION_SETTINGS_STORAGE_KEY,
]);

export const useDashboardSettings = () => {
  const [reviewItems, setReviewItems] = useState<ReviewQueueItem[]>(() => readReviewQueue());
  const [publishedItems, setPublishedItems] = useState<PublishRecord[]>([]);
  const [automationSettings, setAutomationSettings] = useState<AutomationSettings>(
    defaultAutomationSettings,
  );
  const [publishDestinations, setPublishDestinations] = useState<PublishDestinationSettings>(
    defaultPublishDestinationSettings,
  );
  const [cloudDriveConfig, setCloudDriveConfig] = useState<CloudDriveConfig>(defaultCloudDriveConfig);
  const [podcastFeedConfig, setPodcastFeedConfig] = useState<PodcastFeedConfig>(defaultPodcastFeedConfig);

  useEffect(() => {
    persistReviewQueue(reviewItems);
  }, [reviewItems]);

  useEffect(() => {
    // Hydrate all settings on mount
    setPublishDestinations(readPublishDestinationSettings());
    setCloudDriveConfig(
      readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive, defaultCloudDriveConfig),
    );
    setPodcastFeedConfig(
      readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.podcastFeed, defaultPodcastFeedConfig),
    );
    setPublishedItems(readPublishHistory());
    setAutomationSettings(readAutomationSettings());

    // Custom events fire in the same tab — re-read all settings on any relevant change.
    const syncAll = () => {
      setPublishDestinations(readPublishDestinationSettings());
      setCloudDriveConfig(
        readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive, defaultCloudDriveConfig),
      );
      setPodcastFeedConfig(
        readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.podcastFeed, defaultPodcastFeedConfig),
      );
      setPublishedItems(readPublishHistory());
      setAutomationSettings(readAutomationSettings());
    };

    // The native `storage` event fires only in *other* tabs. Filter to keys
    // we actually care about to avoid reacting to unrelated localStorage writes.
    const syncFromOtherTab = (e: StorageEvent) => {
      if (e.key === null || WATCHED_STORAGE_KEYS.has(e.key)) {
        syncAll();
      }
    };

    window.addEventListener(PUBLISH_DESTINATIONS_EVENT, syncAll);
    window.addEventListener(AUTOMATION_SETTINGS_EVENT, syncAll);
    window.addEventListener("storage", syncFromOtherTab);

    return () => {
      window.removeEventListener(PUBLISH_DESTINATIONS_EVENT, syncAll);
      window.removeEventListener(AUTOMATION_SETTINGS_EVENT, syncAll);
      window.removeEventListener("storage", syncFromOtherTab);
    };
  }, []);

  const handleAutomationSettingsChange = useCallback((settings: AutomationSettings) => {
    setAutomationSettings(settings);
    persistAutomationSettings(settings);
  }, []);

  return {
    reviewItems,
    setReviewItems,
    publishedItems,
    setPublishedItems,
    automationSettings,
    publishDestinations,
    setPublishDestinations,
    cloudDriveConfig,
    setCloudDriveConfig,
    podcastFeedConfig,
    setPodcastFeedConfig,
    handleAutomationSettingsChange,
    persistPublishHistory,
    persistPublishDestinationSettings,
  };
};
