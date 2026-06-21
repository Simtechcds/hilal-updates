import { useCallback, useEffect, useState } from "react";
import {
  AUTOMATION_SETTINGS_EVENT,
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
  persistPublishDestinationSettings,
  readPublishDestinationSettings,
  type PublishDestinationSettings,
} from "@/lib/publish-destinations";
import {
  persistPublishHistory,
  readPublishHistory,
  type PublishRecord,
} from "@/lib/publish-history";
import type { ReviewQueueItem } from "@/lib/queue-workflow";
import { persistReviewQueue, readReviewQueue } from "@/lib/review-queue";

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
    setPublishDestinations(readPublishDestinationSettings());
    setCloudDriveConfig(
      readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive, defaultCloudDriveConfig),
    );
    setPodcastFeedConfig(
      readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.podcastFeed, defaultPodcastFeedConfig),
    );
    setPublishedItems(readPublishHistory());
    setAutomationSettings(readAutomationSettings());

    const syncPublishDestinations = () => {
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

    window.addEventListener(PUBLISH_DESTINATIONS_EVENT, syncPublishDestinations);
    window.addEventListener(AUTOMATION_SETTINGS_EVENT, syncPublishDestinations);
    window.addEventListener("storage", syncPublishDestinations);

    return () => {
      window.removeEventListener(PUBLISH_DESTINATIONS_EVENT, syncPublishDestinations);
      window.removeEventListener(AUTOMATION_SETTINGS_EVENT, syncPublishDestinations);
      window.removeEventListener("storage", syncPublishDestinations);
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
    setAutomationSettings,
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
