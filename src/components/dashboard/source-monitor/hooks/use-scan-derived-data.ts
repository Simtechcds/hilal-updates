import { useCallback, useEffect, useMemo } from "react";
import { DASHBOARD_SOURCES } from "@/lib/audio-sources/index";
import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/index";
import type { Source } from "@/types/dashboard";
import {
  MASJID_SITE_SECTION_LABELS,
  MEGA_SECTION_PRIORITY,
} from "../constants";
import {
  formatDateBadge,
  getMasjidSiteRecordedDate,
  getMasjidSiteSection,
  getMegaSection,
  normalizeDateForMatch,
  sortItemsByRecordedDateDesc,
} from "../utils";
import {
  buildExistingAudioReference,
  getExistingAudioMatch,
  getSourceScanItemDateToken,
} from "../utils-existing-match";
import { canQueueScanItem, REVIEW_READY_PROVIDERS } from "../queue-helpers";
import type { SourceFilterState } from "./use-source-filter-state";
import type { ExistingAudioScanResult } from "../types";

type UseScanDerivedDataOptions = {
  scanResults: SourceScanSummary[];
  existingAudioResults: ExistingAudioScanResult[];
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
    () => buildExistingAudioReference(existingAudioResults),
    [existingAudioResults],
  );
  const existingMatchRecords = existingAudioReference.matchRecords;
  const existingCsvLatestDate = existingAudioReference.latestCsvDate;

  const matchedScanResults = useMemo(
    () =>
      scanResults.map((result) => ({
        ...result,
        items: result.items.map((item) => {
          const matchOutcome = getExistingAudioMatch(item, existingMatchRecords);

          return {
            ...item,
            state: matchOutcome.matched ? ("duplicate" as const) : ("new" as const),
            matchReason: matchOutcome.reason,
          };
        }),
      })),
    [existingMatchRecords, scanResults],
  );

  const liveMasjidAvailableDates = useMemo(() => {
    const liveMasjidResult = matchedScanResults.find((result) => result.provider === "livemasjid");
    if (!liveMasjidResult) {
      return [];
    }

    return Array.from(
      new Set(
        liveMasjidResult.items
          .map((item) => normalizeDateForMatch(item.recordedAt))
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort((left, right) => right.localeCompare(left));
  }, [matchedScanResults]);

  const masjidSiteAvailableDates = useMemo(() => {
    const masjidSiteResult = matchedScanResults.find((result) => result.provider === "masjid-site");
    if (!masjidSiteResult) {
      return [];
    }

    return Array.from(
      new Set(
        masjidSiteResult.items
          .filter((item) => getMasjidSiteSection(item) === selectedMasjidSiteSection)
          .map((item) => getMasjidSiteRecordedDate(item))
          .filter((value): value is string => Boolean(value)),
      ),
    ).sort((left, right) => right.localeCompare(left));
  }, [matchedScanResults, selectedMasjidSiteSection]);

  const scopedMasjidSiteDates = useMemo(
    () => masjidSiteAvailableDates.slice(0, Number(masjidSiteLookbackDays)),
    [masjidSiteAvailableDates, masjidSiteLookbackDays],
  );

  const masjidSiteSectionCounts = useMemo(() => {
    const masjidSiteResult = matchedScanResults.find((result) => result.provider === "masjid-site");

    return new Map(
      MASJID_SITE_SECTION_LABELS.map((label) => [
        label,
        masjidSiteResult?.items.filter((item) => getMasjidSiteSection(item) === label).length ?? 0,
      ]),
    );
  }, [matchedScanResults]);

  const scopedLiveMasjidDates = useMemo(
    () => liveMasjidAvailableDates.slice(0, Number(liveMasjidLookbackDays)),
    [liveMasjidAvailableDates, liveMasjidLookbackDays],
  );

  const megaSectionCounts = useMemo(() => {
    const megaResult = matchedScanResults.find((result) => result.provider === "mega-drive");
    const counts = new Map<string, number>();

    megaResult?.items.forEach((item) => {
      const section = getMegaSection(item);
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

  const displayScanResults = useMemo(
    () =>
      matchedScanResults.map((result) => {
        if (result.provider === "masjid-site") {
          const itemsWithinSection = result.items.filter(
            (item) => getMasjidSiteSection(item) === selectedMasjidSiteSection,
          );
          const itemsWithinLookback = sortItemsByRecordedDateDesc(
            itemsWithinSection.filter((item) => {
              const recordedDate = getMasjidSiteRecordedDate(item);
              return recordedDate ? scopedMasjidSiteDates.includes(recordedDate) : true;
            }),
            getMasjidSiteRecordedDate,
          );
          const items =
            selectedMasjidSiteDate === "all"
              ? itemsWithinLookback
              : sortItemsByRecordedDateDesc(
                  itemsWithinLookback.filter(
                    (item) => getMasjidSiteRecordedDate(item) === selectedMasjidSiteDate,
                  ),
                  getMasjidSiteRecordedDate,
                );

          return {
            ...result,
            items,
            message:
              items.length > 0
                ? `Showing ${items.length} ${selectedMasjidSiteSection} item${items.length === 1 ? "" : "s"} from the selected lookback${selectedMasjidSiteDate !== "all" ? ` for Last ${scopedMasjidSiteDates.indexOf(selectedMasjidSiteDate) + 1}` : ""}.`
                : `No ${selectedMasjidSiteSection} items were found for the selected lookback window.`,
          };
        }

        if (result.provider === "mega-drive") {
          const sectionFiltered =
            selectedMegaSection === "all"
              ? result.items
              : result.items.filter((item) => getMegaSection(item) === selectedMegaSection);
          const sortedItems = sortItemsByRecordedDateDesc(sectionFiltered, getSourceScanItemDateToken);
          const items = sortedItems.slice(0, Number(megaLookback));
          const sectionLabel = selectedMegaSection === "all" ? "All sections" : selectedMegaSection;

          return {
            ...result,
            items,
            message:
              items.length > 0
                ? `${sectionLabel} — ${items.length} item${items.length === 1 ? "" : "s"} (last ${megaLookback})`
                : `No items found for ${sectionLabel} in the last ${megaLookback} entries.`,
          };
        }

        if (result.provider === "mixlr") {
          const sortedItems = sortItemsByRecordedDateDesc(result.items, getSourceScanItemDateToken);
          const items = sortedItems.slice(0, Number(mixlrLookback));

          return {
            ...result,
            items,
            message:
              items.length > 0
                ? `Showing ${items.length} Mixlr item${items.length === 1 ? "" : "s"} from the last ${mixlrLookback}.`
                : `No Mixlr items were found for the last ${mixlrLookback} entries.`,
          };
        }

        if (result.provider !== "livemasjid") {
          return result;
        }

        const itemsWithinLookback = result.items.filter((item) => {
          const recordedDate = normalizeDateForMatch(item.recordedAt);
          return recordedDate ? scopedLiveMasjidDates.includes(recordedDate) : false;
        });
        const items =
          selectedLiveMasjidDate === "all"
            ? itemsWithinLookback
            : itemsWithinLookback.filter(
                (item) => normalizeDateForMatch(item.recordedAt) === selectedLiveMasjidDate,
              );

        return {
          ...result,
          items,
          message:
            items.length > 0
              ? `Showing ${items.length} Live Masjid item${items.length === 1 ? "" : "s"} from the latest ${liveMasjidLookbackDays} day${liveMasjidLookbackDays === "1" ? "" : "s"}${selectedLiveMasjidDate !== "all" ? ` for ${formatDateBadge(selectedLiveMasjidDate)}` : ""}.`
              : `No Live Masjid items were found for the selected ${selectedLiveMasjidDate === "all" ? "day range" : "date filter"}.`,
        };
      }),
    [
      liveMasjidLookbackDays,
      matchedScanResults,
      megaLookback,
      mixlrLookback,
      scopedLiveMasjidDates,
      scopedMasjidSiteDates,
      selectedLiveMasjidDate,
      selectedMasjidSiteDate,
      selectedMasjidSiteSection,
      selectedMegaSection,
    ],
  );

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

  const queuedPipelineItemIds = useMemo(
    () => new Set(queuedItemIds.map((id) => String(id))),
    [queuedItemIds],
  );

  const reviewScanResults = useMemo(
    () =>
      matchedScanResults
        .filter((result) => REVIEW_READY_PROVIDERS.has(result.provider))
        .map((result) => ({
          ...result,
          items: result.items.filter((item) => {
            const queueId = `${result.provider}:${item.id}`;
            return item.state === "new" && !queuedPipelineItemIds.has(queueId);
          }),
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
