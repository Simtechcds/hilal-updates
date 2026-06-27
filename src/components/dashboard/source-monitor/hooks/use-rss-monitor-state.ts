import { useMemo, useEffect } from "react";
import { toast } from "@/components/ui/sonner";
import { RSS_FEED_TABS, type RssFeedTabId } from "../constants";
import { getRssFeedTab } from "../utils";
import type { ExistingAudioScanResult, ExistingAudioFeed } from "../types";

export const useRssMonitorState = ({
  existingAudioFeeds,
  setExistingAudioFeeds,
  existingAudioResultsById,
  selectedRssFeedTab,
  setSelectedRssFeedTab,
  setEditingExistingSources,
  setExistingAudioResults,
}: {
  existingAudioFeeds: ExistingAudioFeed[];
  setExistingAudioFeeds: React.Dispatch<React.SetStateAction<ExistingAudioFeed[]>>;
  existingAudioResultsById: Map<string, ExistingAudioScanResult>;
  selectedRssFeedTab: RssFeedTabId;
  setSelectedRssFeedTab: (tab: RssFeedTabId) => void;
  setEditingExistingSources: React.Dispatch<React.SetStateAction<boolean>>;
  setExistingAudioResults: React.Dispatch<React.SetStateAction<ExistingAudioScanResult[]>>;
}) => {
  const toggleExistingAudioFeed = (id: string, enabled: boolean) => {
    setExistingAudioFeeds((current) =>
      current.map((feed) => (feed.id === id ? { ...feed, enabled } : feed)),
    );
  };

  const updateExistingAudioFeed = (id: string, key: "category" | "url", value: string) => {
    setExistingAudioFeeds((current) =>
      current.map((feed) => (feed.id === id ? { ...feed, [key]: value } : feed)),
    );
  };

  const addExistingAudioFeed = () => {
    const nextNumber = existingAudioFeeds.length + 1;

    setExistingAudioFeeds((current) => [
      ...current,
      {
        id: `custom-feed-${Date.now()}`,
        category: `Custom Feed ${nextNumber}`,
        url: "",
        enabled: true,
      },
    ]);
    setSelectedRssFeedTab("other");
    setEditingExistingSources(true);
  };

  const removeExistingAudioFeed = (id: string) => {
    setExistingAudioFeeds((current) => current.filter((feed) => feed.id !== id));
    setExistingAudioResults((current) => current.filter((result) => result.id !== id));
  };

  const clearRssExistingAudioResult = (feedId: string) => {
    setExistingAudioResults((current) => current.filter((result) => result.id !== feedId));
    toast.success("RSS preview cleared");
  };

  const enabledExistingFeeds = existingAudioFeeds.filter((feed) => feed.enabled);
  
  const existingRssPreviewCount = enabledExistingFeeds.reduce(
    (total, feed) => total + (existingAudioResultsById.get(feed.id)?.items.length ?? 0),
    0,
  );
  
  const existingRssResultCount = enabledExistingFeeds.filter((feed) =>
    existingAudioResultsById.has(feed.id),
  ).length;

  const rssFeedTabCounts = useMemo(() => {
    const counts = new Map<RssFeedTabId, { total: number; enabled: number }>();

    RSS_FEED_TABS.forEach((tab) => counts.set(tab.id, { total: 0, enabled: 0 }));
    existingAudioFeeds.forEach((feed) => {
      const tabId = getRssFeedTab(feed);
      const current = counts.get(tabId) ?? { total: 0, enabled: 0 };
      counts.set(tabId, {
        total: current.total + 1,
        enabled: current.enabled + (feed.enabled ? 1 : 0),
      });
    });

    return counts;
  }, [existingAudioFeeds]);

  const getRssFeedTabCounts = (tabId: RssFeedTabId) =>
    rssFeedTabCounts.get(tabId) ?? { total: 0, enabled: 0 };

  const visibleRssFeedsForTab = useMemo(
    () => existingAudioFeeds.filter((feed) => getRssFeedTab(feed) === selectedRssFeedTab),
    [existingAudioFeeds, selectedRssFeedTab],
  );

  useEffect(() => {
    if ((rssFeedTabCounts.get(selectedRssFeedTab)?.total ?? 0) > 0) {
      return;
    }

    const nextTab = RSS_FEED_TABS.find((tab) => (rssFeedTabCounts.get(tab.id)?.total ?? 0) > 0);
    if (nextTab) {
      setSelectedRssFeedTab(nextTab.id);
    }
  }, [rssFeedTabCounts, selectedRssFeedTab, setSelectedRssFeedTab]);

  return {
    toggleExistingAudioFeed,
    updateExistingAudioFeed,
    addExistingAudioFeed,
    removeExistingAudioFeed,
    clearRssExistingAudioResult,
    enabledExistingFeeds,
    existingRssPreviewCount,
    existingRssResultCount,
    rssFeedTabCounts,
    getRssFeedTabCounts,
    visibleRssFeedsForTab,
  };
};
