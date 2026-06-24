import { useEffect, useState } from "react";
import type { SourceScanSnapshot } from "@/lib/source-scan-snapshot";
import { resolveSourceTab } from "./queue-helpers";
import type { SourceMonitorProps } from "./types";
import { useConfiguredSourceScan } from "./hooks/use-configured-source-scan";
import { useExistingAudioMonitor } from "./hooks/use-existing-audio-monitor";
import { useScanDerivedData } from "./hooks/use-scan-derived-data";
import { useSourceFilterState } from "./hooks/use-source-filter-state";
import { useSourceQueueSelection } from "./hooks/use-source-queue-selection";

export function useSourceMonitor({
  onSendToReview,
  queuedItemIds = [],
  sourceView = "review",
  onScanSnapshotChange,
  onRegisterRunScan,
}: SourceMonitorProps) {
  const [activeSourceTab, setActiveSourceTab] = useState(resolveSourceTab(sourceView));

  useEffect(() => {
    setActiveSourceTab(resolveSourceTab(sourceView));
  }, [sourceView]);

  const filters = useSourceFilterState();
  const configuredScan = useConfiguredSourceScan({ onRegisterRunScan });
  const existingAudio = useExistingAudioMonitor({
    existingSourceFilter: filters.existingSourceFilter,
    selectedRssFeedTab: filters.selectedRssFeedTab,
    setSelectedRssFeedTab: filters.setSelectedRssFeedTab,
    selectedCsvCategoryTab: filters.selectedCsvCategoryTab,
    setSelectedCsvCategoryTab: filters.setSelectedCsvCategoryTab,
    existingCsvLookback: filters.existingCsvLookback,
  });

  const derivedData = useScanDerivedData({
    scanResults: configuredScan.scanResults,
    existingAudioResults: existingAudio.existingAudioResults,
    queuedItemIds,
    filters,
  });

  const queueSelection = useSourceQueueSelection({
    onSendToReview,
    selectableQueueItems: derivedData.selectableQueueItems,
    reviewQueueableItems: derivedData.reviewQueueableItems,
    queuedPipelineItemIds: derivedData.queuedPipelineItemIds,
  });

  useEffect(() => {
    if (!onScanSnapshotChange) {
      return;
    }

    const existingMatchCounts: Record<string, number> = {};
    let newSourceCount = 0;

    derivedData.matchedScanResults.forEach((result) => {
      const duplicateCount = result.items.filter((item) => item.state === "duplicate").length;
      const newCount = result.items.filter((item) => item.state === "new").length;
      existingMatchCounts[result.provider] = duplicateCount;
      newSourceCount += newCount;
    });

    const snapshot: SourceScanSnapshot = {
      scanResults: derivedData.matchedScanResults,
      lastScanLabel: configuredScan.lastScanLabel,
      existingMatchCounts,
      newSourceCount,
      reviewSourceCount: derivedData.reviewTotalItems,
      csvItemCount: existingAudio.csvExistingAudioResult?.items.length ?? 0,
      rssItemCount: existingAudio.existingRssPreviewCount,
      enabledRssFeedCount: existingAudio.enabledExistingFeeds.length,
      isScanning: configuredScan.isScanning,
      lastScanError: configuredScan.scanError,
    };

    onScanSnapshotChange(snapshot);
  }, [
    configuredScan.isScanning,
    configuredScan.lastScanLabel,
    configuredScan.scanError,
    derivedData.matchedScanResults,
    derivedData.reviewTotalItems,
    existingAudio.csvExistingAudioResult?.items.length,
    existingAudio.enabledExistingFeeds.length,
    existingAudio.existingRssPreviewCount,
    onScanSnapshotChange,
  ]);

  return {
    activeSourceTab,
    setActiveSourceTab,
    lastScanLabel: configuredScan.lastScanLabel,
    runScan: configuredScan.runScan,
    isScanning: configuredScan.isScanning,
    scanNotice: configuredScan.scanNotice,
    scanError: configuredScan.scanError,
    newSourceFilter: filters.newSourceFilter,
    setNewSourceFilter: filters.setNewSourceFilter,
    displayScanResults: derivedData.displayScanResults,
    reviewScanResults: derivedData.reviewScanResults,
    existingCsvLatestDate: derivedData.existingCsvLatestDate,
    getReviewDateReference: derivedData.getReviewDateReference,
    matchedScanResults: derivedData.matchedScanResults,
    visibleNewSources: derivedData.visibleNewSources,
    scanResultsByProvider: derivedData.scanResultsByProvider,
    totalScanItems: derivedData.totalScanItems,
    reviewTotalItems: derivedData.reviewTotalItems,
    selectedQueueIds: queueSelection.selectedQueueIds,
    selectedQueueIdSet: queueSelection.selectedQueueIdSet,
    hasSelectedQueueItems: queueSelection.hasSelectedQueueItems,
    queueableItems: queueSelection.queueableItems,
    reviewQueueableItems: queueSelection.reviewQueueableItems,
    queuedPipelineItemIds: derivedData.queuedPipelineItemIds,
    isQueueSelectableItem: queueSelection.isQueueSelectableItem,
    toggleQueueSelection: queueSelection.toggleQueueSelection,
    selectAllNewItems: queueSelection.selectAllNewItems,
    selectAllReviewItems: queueSelection.selectAllReviewItems,
    clearSelectedNewItems: queueSelection.clearSelectedNewItems,
    sendSelectedToReview: queueSelection.sendSelectedToReview,
    sendSingleToReview: queueSelection.sendSingleToReview,
    openSourcePreview: queueSelection.openSourcePreview,
    sourcePreviewItem: queueSelection.sourcePreviewItem,
    setSourcePreviewItem: queueSelection.setSourcePreviewItem,
    scrollToSourceResults: queueSelection.scrollToSourceResults,
    openSourceLink: queueSelection.openSourceLink,
    selectedMasjidSiteSection: filters.selectedMasjidSiteSection,
    setSelectedMasjidSiteSection: filters.setSelectedMasjidSiteSection,
    setSelectedMasjidSiteDate: filters.setSelectedMasjidSiteDate,
    masjidSiteSectionCounts: derivedData.masjidSiteSectionCounts,
    masjidSiteLookbackDays: filters.masjidSiteLookbackDays,
    setMasjidSiteLookbackDays: filters.setMasjidSiteLookbackDays,
    selectedMegaSection: filters.selectedMegaSection,
    setSelectedMegaSection: filters.setSelectedMegaSection,
    megaSectionCounts: derivedData.megaSectionCounts,
    megaLookback: filters.megaLookback,
    setMegaLookback: filters.setMegaLookback,
    mixlrLookback: filters.mixlrLookback,
    setMixlrLookback: filters.setMixlrLookback,
    megaFolderLinks: configuredScan.megaFolderLinks,
    editingMegaLinks: configuredScan.editingMegaLinks,
    setEditingMegaLinks: configuredScan.setEditingMegaLinks,
    updateMegaFolderLink: configuredScan.updateMegaFolderLink,
    liveMasjidAvailableDates: derivedData.liveMasjidAvailableDates,
    liveMasjidLookbackDays: filters.liveMasjidLookbackDays,
    setLiveMasjidLookbackDays: filters.setLiveMasjidLookbackDays,
    selectedLiveMasjidDate: filters.selectedLiveMasjidDate,
    setSelectedLiveMasjidDate: filters.setSelectedLiveMasjidDate,
    scopedLiveMasjidDates: derivedData.scopedLiveMasjidDates,
    editingExistingSources: existingAudio.editingExistingSources,
    setEditingExistingSources: existingAudio.setEditingExistingSources,
    isExistingAudioScanning: existingAudio.isExistingAudioScanning,
    existingAudioScanNotice: existingAudio.existingAudioScanNotice,
    existingAudioLastScanLabel: existingAudio.existingAudioLastScanLabel,
    existingSourceFilter: filters.existingSourceFilter,
    setExistingSourceFilter: filters.setExistingSourceFilter,
    existingSummaryCards: existingAudio.existingSummaryCards,
    scrollToExistingBlock: existingAudio.scrollToExistingBlock,
    scanExistingAudios: existingAudio.scanExistingAudios,
    addExistingAudioFeed: existingAudio.addExistingAudioFeed,
    hasVisibleExistingCsvBlock: existingAudio.hasVisibleExistingCsvBlock,
    hasVisibleExistingRssBlock: existingAudio.hasVisibleExistingRssBlock,
    existingAudioCsvEnabled: existingAudio.existingAudioCsvEnabled,
    setExistingAudioCsvEnabled: existingAudio.setExistingAudioCsvEnabled,
    csvExistingAudioResult: existingAudio.csvExistingAudioResult,
    clearCsvExistingAudioResult: existingAudio.clearCsvExistingAudioResult,
    existingAudioCsvUrl: existingAudio.existingAudioCsvUrl,
    setExistingAudioCsvUrl: existingAudio.setExistingAudioCsvUrl,
    existingRssPreviewCount: existingAudio.existingRssPreviewCount,
    existingAudioLookback: existingAudio.existingAudioLookback,
    setExistingAudioLookback: existingAudio.setExistingAudioLookback,
    existingCsvLookback: filters.existingCsvLookback,
    setExistingCsvLookback: filters.setExistingCsvLookback,
    existingAudioFeeds: existingAudio.existingAudioFeeds,
    existingAudioResultsById: existingAudio.existingAudioResultsById,
    toggleExistingAudioFeed: existingAudio.toggleExistingAudioFeed,
    updateExistingAudioFeed: existingAudio.updateExistingAudioFeed,
    removeExistingAudioFeed: existingAudio.removeExistingAudioFeed,
    clearRssExistingAudioResult: existingAudio.clearRssExistingAudioResult,
    selectedRssFeedTab: filters.selectedRssFeedTab,
    setSelectedRssFeedTab: filters.setSelectedRssFeedTab,
    rssFeedTabCounts: existingAudio.rssFeedTabCounts,
    getRssFeedTabCounts: existingAudio.getRssFeedTabCounts,
    visibleRssFeedsForTab: existingAudio.visibleRssFeedsForTab,
    selectedCsvCategoryTab: filters.selectedCsvCategoryTab,
    setSelectedCsvCategoryTab: filters.setSelectedCsvCategoryTab,
    getCsvCategoryTabCount: existingAudio.getCsvCategoryTabCount,
    visibleCsvItemsForTab: existingAudio.visibleCsvItemsForTab,
  };
}

export type SourceMonitorViewModel = ReturnType<typeof useSourceMonitor>;
