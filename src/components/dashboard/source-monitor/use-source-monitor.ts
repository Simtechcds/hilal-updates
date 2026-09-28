import { startTransition, useCallback, useEffect, useState } from "react";
import { buildSourceScanSnapshot, type SourceScanSnapshot } from "@/lib/source-scan-snapshot";
import { resolveSourceTab } from "./queue-helpers";
import type { SourceMonitorProps } from "./types";
import { useExistingAudioMonitor } from "./hooks/use-existing-audio-monitor";
import { useScanDerivedData } from "./hooks/use-scan-derived-data";
import { useSourceFilterState } from "./hooks/use-source-filter-state";
import { useSourceQueueSelection } from "./hooks/use-source-queue-selection";

export function useSourceMonitor({
  onSendToReview,
  queuedItemIds = [],
  pipelineItems = [],
  sourceView = "review",
  configuredScan,
  onScanSnapshotChange,
  onSourceViewChange,
}: SourceMonitorProps) {
  const [activeSourceTab, setActiveSourceTab] = useState(resolveSourceTab(sourceView));

  useEffect(() => {
    setActiveSourceTab(resolveSourceTab(sourceView));
  }, [sourceView]);

  const handleSourceTabChange = useCallback(
    (tab: string) => {
      setActiveSourceTab(tab);
      if (tab === "new" || tab === "existing") {
        onSourceViewChange?.(tab);
      }
    },
    [onSourceViewChange],
  );

  const filters = useSourceFilterState();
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
    pipelineItems,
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

    // Index owns the live snapshot until this monitor mounts.
    // Rebuild only for scan, catalogue, or queue changes, and not while the
    // browser tab is hidden. isScanning stays false so a background scan
    // does not rebuild Process.
    let timer = 0;
    let waitingForVisible = false;

    const build = () => {
      const snapshot = buildSourceScanSnapshot({
        scanResults: configuredScan.scanResults,
        existingAudioResults: existingAudio.existingAudioResults,
        existingAudioFeeds: existingAudio.existingAudioFeeds,
        lastScanLabel: configuredScan.lastScanLabel,
        isScanning: false,
        lastScanError: configuredScan.scanError,
        queuedItemIds,
      });

      startTransition(() => onScanSnapshotChange(snapshot));
    };

    const arm = () => {
      window.clearTimeout(timer);
      if (document.hidden) {
        waitingForVisible = true;
        return;
      }
      waitingForVisible = false;
      timer = window.setTimeout(build, 120);
    };

    const onVisibility = () => {
      if (document.hidden) {
        window.clearTimeout(timer);
        waitingForVisible = true;
        return;
      }
      if (waitingForVisible) {
        arm();
      }
    };

    arm();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [
    configuredScan.lastScanLabel,
    configuredScan.scanError,
    configuredScan.scanResults,
    existingAudio.existingAudioResults,
    existingAudio.existingAudioFeeds,
    onScanSnapshotChange,
    queuedItemIds,
  ]);

  return {
    activeSourceTab,
    setActiveSourceTab: handleSourceTabChange,
    lastScanLabel: configuredScan.lastScanLabel,
    runScan: configuredScan.runScan,
    isScanning: configuredScan.isScanning,
    scanNotice: configuredScan.scanNotice,
    scanError: configuredScan.scanError,
    newSourceFilter: filters.newSourceFilter,
    setNewSourceFilter: filters.setNewSourceFilter,
    catalogueLoaded: derivedData.catalogueLoaded,
    catalogueWarning: derivedData.catalogueWarning,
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
    megaVerifyReport: configuredScan.megaVerifyReport,
    isMegaVerifying: configuredScan.isMegaVerifying,
    repairingMegaItemIds: configuredScan.repairingMegaItemIds,
    repairMegaScanItem: configuredScan.repairMegaScanItem,
    verifyMegaSharedLinks: configuredScan.verifyMegaSharedLinks,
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
