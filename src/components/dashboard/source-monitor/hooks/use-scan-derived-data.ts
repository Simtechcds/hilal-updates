import { useCallback, useEffect, useMemo } from "react";
import { DASHBOARD_SOURCES, sortSourceScanItemsByNewest } from "@/lib/audio-sources/index";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/index";
import type { Source } from "@/types/dashboard";
import {
  MASJID_SITE_SECTION_LABELS,
  MEGA_SECTION_PRIORITY,
} from "../constants";
import { getMasjidSiteSection, getMegaSection } from "../utils";
import {
  applySourceDisplayFilters,
  getLiveMasjidAvailableDates,
  getMasjidSiteAvailableDates,
  getScopedLiveMasjidDates,
  getScopedMasjidSiteDates,
} from "@/lib/source-display-filters";
import { getCatalogueLoadWarning } from "@/lib/source-scan-snapshot";
import {
  buildExistingAudioReference,
  getExistingAudioMatch,
  getSourceScanItemDateToken,
} from "../utils-existing-match";
import { canQueueScanItem, REVIEW_READY_PROVIDERS } from "../queue-helpers";
import type { SourceFilterState } from "./use-source-filter-state";
import type { ExistingAudioScanResult, PipelineAudioRef } from "../types";

type UseScanDerivedDataOptions = {
  scanResults: SourceScanSummary[];
  existingAudioResults: ExistingAudioScanResult[];
  pipelineItems?: PipelineAudioRef[];
  queuedItemIds: string[];
  filters: SourceFilterState;
};

export const useScanDerivedData = ({
  scanResults,
  existingAudioResults,
  queuedItemIds,
  filters,
}: UseScanDerivedDataOptions) => {
  const {
    newSourceFilter,
    selectedMasjidSiteSection,
    masjidSiteLookbackDays,
    selectedMasjidSiteDate,
    liveMasjidLookbackDays,
    selectedLiveMasjidDate,
    selectedMegaSection,
    megaLookback,
    mixlrLookback,
    setSelectedMasjidSiteSection,
    setSelectedMasjidSiteDate,
    setSelectedLiveMasjidDate,
    setSelectedMegaSection,
  } = filters;

  const existingAudioReference = useMemo(
    // New/Existing badges are catalogue-only: CSV + RSS. Pipeline state only
    // controls whether an item can be queued again.
    () => buildExistingAudioReference(existingAudioResults),
    [existingAudioResults],
  );
  const existingMatchRecords = existingAudioReference.matchRecords;
  const existingCsvLatestDate = existingAudioReference.latestCsvDate;

  const queuedPipelineItemIds = useMemo(
    () => new Set(queuedItemIds.map((id) => String(id))),
    [queuedItemIds],
  );

  // Nothing can be called "new" until the CSV/RSS catalogue is in memory —
  // otherwise every scanned file looks unmatched and New sources fills up.
  const canClassifyNew = existingMatchRecords.length > 0;
  const catalogueWarning = useMemo(
    () => getCatalogueLoadWarning(existingAudioResults),
    [existingAudioResults],
  );

  const matchedScanResults = useMemo(
    () =>
      scanResults.map((result) => ({
        ...result,
        items: result.items.map((item) => {
          const queueId = `${result.provider}:${item.id}`;
          const matchOutcome = canClassifyNew
            ? getExistingAudioMatch(item, existingMatchRecords)
            : { matched: true, reason: undefined };
          const inPipeline = queuedPipelineItemIds.has(queueId);

          return {
            ...item,
            state: matchOutcome.matched ? ("duplicate" as const) : ("new" as const),
            matchReason: matchOutcome.reason ?? (inPipeline ? ("pipeline" as const) : undefined),
          };
        }),
      })),
    [canClassifyNew, existingMatchRecords, queuedPipelineItemIds, scanResults],
  );

  const liveMasjidAvailableDates = useMemo(() => {
    const liveMasjidResult = matchedScanResults.find((result) => result.provider === "livemasjid");
    return liveMasjidResult ? getLiveMasjidAvailableDates(liveMasjidResult.items) : [];
  }, [matchedScanResults]);

  const masjidSiteAvailableDates = useMemo(() => {
    const masjidSiteResult = matchedScanResults.find((result) => result.provider === "masjid-site");
    return masjidSiteResult
      ? getMasjidSiteAvailableDates(masjidSiteResult.items, selectedMasjidSiteSection)
      : [];
  }, [matchedScanResults, selectedMasjidSiteSection]);

  const scopedMasjidSiteDates = useMemo(() => {
    const masjidSiteResult = matchedScanResults.find((result) => result.provider === "masjid-site");
    return masjidSiteResult
      ? getScopedMasjidSiteDates(
          masjidSiteResult.items,
          selectedMasjidSiteSection,
          masjidSiteLookbackDays,
        )
      : [];
  }, [masjidSiteLookbackDays, matchedScanResults, selectedMasjidSiteSection]);

  const masjidSiteSectionCounts = useMemo(() => {
    const masjidSiteResult = matchedScanResults.find((result) => result.provider === "masjid-site");

    return new Map(
      MASJID_SITE_SECTION_LABELS.map((label) => [
        label,
        masjidSiteResult?.items.filter((item) => getMasjidSiteSection(item) === label).length ?? 0,
      ]),
    );
  }, [matchedScanResults]);

  const scopedLiveMasjidDates = useMemo(() => {
    const liveMasjidResult = matchedScanResults.find((result) => result.provider === "livemasjid");
    return liveMasjidResult
      ? getScopedLiveMasjidDates(liveMasjidResult.items, liveMasjidLookbackDays)
      : [];
  }, [liveMasjidLookbackDays, matchedScanResults]);

  const megaSectionCounts = useMemo(() => {
    const megaResult = matchedScanResults.find((result) => result.provider === "mega-drive");
    const counts = new Map<string, number>();
    const rollupSection = (section: string) =>
      ["After Asr", "After Maghrib", "Hayatus Sahaba", "Saturday Morning"].includes(section)
        ? "Shubguzari"
        : section;

    megaResult?.items
      .filter((item) => item.state === "new")
      .forEach((item) => {
        const section = rollupSection(getMegaSection(item));
        counts.set(section, (counts.get(section) ?? 0) + 1);
      });

    return new Map(
      [...counts.entries()].sort(([leftLabel], [rightLabel]) => {
        const leftPriority = MEGA_SECTION_PRIORITY.indexOf(leftLabel as (typeof MEGA_SECTION_PRIORITY)[number]);
        const rightPriority = MEGA_SECTION_PRIORITY.indexOf(rightLabel as (typeof MEGA_SECTION_PRIORITY)[number]);

        return (
          (leftPriority === -1 ? 999 : leftPriority) - (rightPriority === -1 ? 999 : rightPriority) ||
          leftLabel.localeCompare(rightLabel)
        );
      }),
    );
  }, [matchedScanResults]);

  const displayScanResults = useMemo(() => {
    // Lookback is "newest unmatched files", not "newest files then hide matches".
    // Otherwise published Jalsa/Special dumps crowd Morning and Shubguzari out of New sources.
    const unmatchedOnly = matchedScanResults.map((result) => ({
      ...result,
      items: result.items.filter((item) => item.state === "new"),
    }));

    return applySourceDisplayFilters(unmatchedOnly, {
      selectedMasjidSiteSection,
      masjidSiteLookbackDays,
      selectedMasjidSiteDate,
      liveMasjidLookbackDays,
      selectedLiveMasjidDate,
      selectedMegaSection,
      megaLookback,
      mixlrLookback,
    }).filter((result) => result.items.length > 0);
  }, [
    liveMasjidLookbackDays,
    matchedScanResults,
    masjidSiteLookbackDays,
    megaLookback,
    mixlrLookback,
    selectedLiveMasjidDate,
    selectedMasjidSiteDate,
    selectedMasjidSiteSection,
    selectedMegaSection,
  ]);

  const visibleNewSources = useMemo(
    () =>
      DASHBOARD_SOURCES.filter(
        (source) => newSourceFilter === "all" || source.provider === newSourceFilter,
      ),
    [newSourceFilter],
  );

  const scanResultsByProvider = useMemo(
    () => new Map(displayScanResults.map((result) => [result.provider, result])),
    [displayScanResults],
  );

  const totalScanItems = useMemo(
    () => displayScanResults.reduce((total, result) => total + result.items.length, 0),
    [displayScanResults],
  );

  const reviewScanResults = useMemo(
    () =>
      matchedScanResults
        .filter((result) => REVIEW_READY_PROVIDERS.has(result.provider))
        .map((result) => ({
          ...result,
          items: sortSourceScanItemsByNewest(
            result.items.filter((item) => {
              const queueId = `${result.provider}:${item.id}`;
              return item.state === "new" && !queuedPipelineItemIds.has(queueId);
            }),
          ),
        }))
        .filter((result) => result.items.length > 0),
    [matchedScanResults, queuedPipelineItemIds],
  );

  const getReviewDateReference = useCallback(
    (item: SourceScanItem) => {
      const itemDate = getSourceScanItemDateToken(item);

      if (!itemDate || !existingCsvLatestDate) {
        return undefined;
      }

      return itemDate <= existingCsvLatestDate ? ("before-csv-ref" as const) : ("after-csv-ref" as const);
    },
    [existingCsvLatestDate],
  );

  const reviewTotalItems = useMemo(
    () => reviewScanResults.reduce((total, result) => total + result.items.length, 0),
    [reviewScanResults],
  );

  const selectableQueueItems = useMemo(
    () =>
      displayScanResults.flatMap((result) =>
        result.items
          .filter((item) => canQueueScanItem(result.provider, item, queuedPipelineItemIds))
          .map((item) => ({
            queueId: `${result.provider}:${item.id}`,
            result,
            item,
          })),
      ),
    [displayScanResults, queuedPipelineItemIds],
  );

  const reviewQueueableItems = useMemo(
    () =>
      reviewScanResults.flatMap((result) =>
        result.items.map((item) => ({
          queueId: `${result.provider}:${item.id}`,
          result,
          item,
        })),
      ),
    [reviewScanResults],
  );

  useEffect(() => {
    if (selectedLiveMasjidDate === "all") {
      return;
    }

    if (!scopedLiveMasjidDates.includes(selectedLiveMasjidDate)) {
      setSelectedLiveMasjidDate("all");
    }
  }, [scopedLiveMasjidDates, selectedLiveMasjidDate, setSelectedLiveMasjidDate]);

  useEffect(() => {
    if ((masjidSiteSectionCounts.get(selectedMasjidSiteSection) ?? 0) > 0) {
      return;
    }

    const nextSection = MASJID_SITE_SECTION_LABELS.find(
      (label) => (masjidSiteSectionCounts.get(label) ?? 0) > 0,
    );

    if (nextSection) {
      setSelectedMasjidSiteSection(nextSection);
    }
  }, [masjidSiteSectionCounts, selectedMasjidSiteSection, setSelectedMasjidSiteSection]);

  useEffect(() => {
    if (selectedMasjidSiteDate === "all") {
      return;
    }

    if (!scopedMasjidSiteDates.includes(selectedMasjidSiteDate)) {
      setSelectedMasjidSiteDate("all");
    }
  }, [scopedMasjidSiteDates, selectedMasjidSiteDate, setSelectedMasjidSiteDate]);

  useEffect(() => {
    if (selectedMegaSection === "all") {
      return;
    }

    if (!megaSectionCounts.has(selectedMegaSection)) {
      setSelectedMegaSection("all");
    }
  }, [megaSectionCounts, selectedMegaSection, setSelectedMegaSection]);

  return {
    catalogueLoaded: canClassifyNew,
    catalogueWarning,
    matchedScanResults,
    displayScanResults,
    reviewScanResults,
    visibleNewSources,
    scanResultsByProvider,
    totalScanItems,
    reviewTotalItems,
    existingCsvLatestDate,
    getReviewDateReference,
    queuedPipelineItemIds,
    selectableQueueItems,
    reviewQueueableItems,
    liveMasjidAvailableDates,
    masjidSiteSectionCounts,
    megaSectionCounts,
    scopedLiveMasjidDates,
  };
};
