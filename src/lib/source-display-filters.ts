import type { SourceScanItem, SourceScanSummary } from "@/lib/audio-sources/index";
import type { MasjidSiteSectionLabel } from "@/components/dashboard/source-monitor/types";
import {
  formatDateBadge,
  getMasjidSiteRecordedDate,
  getMasjidSiteSection,
  getMegaSection,
  normalizeDateForMatch,
  sortItemsByRecordedDateDesc,
} from "@/components/dashboard/source-monitor/utils";
import { getSourceScanItemDateToken } from "@/components/dashboard/source-monitor/utils-existing-match";

export type SourceDisplayFilterPrefs = {
  selectedMasjidSiteSection: MasjidSiteSectionLabel;
  masjidSiteLookbackDays: string;
  selectedMasjidSiteDate: string;
  liveMasjidLookbackDays: string;
  selectedLiveMasjidDate: string;
  selectedMegaSection: string;
  megaLookback: string;
  mixlrLookback: string;
};

const takeNewestPerMegaSection = (items: SourceScanItem[], lookback: number) => {
  const takenPerSection = new Map<string, number>();
  const taken: SourceScanItem[] = [];

  for (const item of items) {
    const section = getMegaSection(item);
    const count = takenPerSection.get(section) ?? 0;
    if (count >= lookback) {
      continue;
    }
    taken.push(item);
    takenPerSection.set(section, count + 1);
  }

  return taken;
};

const distinctRecordedDates = (items: SourceScanItem[], getDate: (item: SourceScanItem) => string | undefined) =>
  Array.from(
    new Set(items.map((item) => getDate(item)).filter((value): value is string => Boolean(value))),
  ).sort((left, right) => right.localeCompare(left));

export const getLiveMasjidAvailableDates = (items: SourceScanItem[]) =>
  distinctRecordedDates(items, (item) => normalizeDateForMatch(item.recordedAt));

export const getScopedLiveMasjidDates = (items: SourceScanItem[], lookbackDays: string) =>
  getLiveMasjidAvailableDates(items).slice(0, Number(lookbackDays));

export const getMasjidSiteAvailableDates = (items: SourceScanItem[], section: MasjidSiteSectionLabel) =>
  distinctRecordedDates(
    items.filter((item) => getMasjidSiteSection(item) === section),
    getMasjidSiteRecordedDate,
  );

export const getScopedMasjidSiteDates = (
  items: SourceScanItem[],
  section: MasjidSiteSectionLabel,
  lookbackDays: string,
) => getMasjidSiteAvailableDates(items, section).slice(0, Number(lookbackDays));

const countDistinctLiveMasjidDays = (items: SourceScanItem[]) => getLiveMasjidAvailableDates(items).length;

const countDistinctMasjidSiteDays = (items: SourceScanItem[]) =>
  distinctRecordedDates(items, getMasjidSiteRecordedDate).length;

export const applySourceDisplayFilter = (
  result: SourceScanSummary,
  prefs: SourceDisplayFilterPrefs,
): SourceScanSummary => {
  if (result.provider === "masjid-site") {
    const scopedMasjidSiteDates = getScopedMasjidSiteDates(
      result.items,
      prefs.selectedMasjidSiteSection,
      prefs.masjidSiteLookbackDays,
    );
    const itemsWithinSection = result.items.filter(
      (item) => getMasjidSiteSection(item) === prefs.selectedMasjidSiteSection,
    );
    const itemsWithinLookback = sortItemsByRecordedDateDesc(
      itemsWithinSection.filter((item) => {
        const recordedDate = getMasjidSiteRecordedDate(item);
        return recordedDate ? scopedMasjidSiteDates.includes(recordedDate) : true;
      }),
      getMasjidSiteRecordedDate,
    );
    const items =
      prefs.selectedMasjidSiteDate === "all"
        ? itemsWithinLookback
        : sortItemsByRecordedDateDesc(
            itemsWithinLookback.filter(
              (item) => getMasjidSiteRecordedDate(item) === prefs.selectedMasjidSiteDate,
            ),
            getMasjidSiteRecordedDate,
          );

    return {
      ...result,
      items,
      message:
        items.length > 0
          ? `Showing ${items.length} ${prefs.selectedMasjidSiteSection} item${items.length === 1 ? "" : "s"} from the selected lookback${prefs.selectedMasjidSiteDate !== "all" ? ` for Last ${scopedMasjidSiteDates.indexOf(prefs.selectedMasjidSiteDate) + 1}` : ""}.`
          : `No ${prefs.selectedMasjidSiteSection} items were found for the selected lookback window.`,
    };
  }

  if (result.provider === "mega-drive") {
    const lookback = Math.max(1, Number(prefs.megaLookback) || 5);
    const sectionFiltered =
      prefs.selectedMegaSection === "all"
        ? result.items
        : result.items.filter((item) => {
            const section = getMegaSection(item);
            if (section === prefs.selectedMegaSection) return true;
            if (prefs.selectedMegaSection === "Shubguzari") {
              return ["After Asr", "After Maghrib", "Hayatus Sahaba", "Saturday Morning"].includes(section);
            }
            return false;
          });
    const sortedItems = sortItemsByRecordedDateDesc(sectionFiltered, getSourceScanItemDateToken);
    // "All" must keep recent Morning *and* Shubguzari, not only the newest files globally.
    const items =
      prefs.selectedMegaSection === "all"
        ? takeNewestPerMegaSection(sortedItems, lookback)
        : sortedItems.slice(0, lookback);
    const sectionLabel = prefs.selectedMegaSection === "all" ? "All sections" : prefs.selectedMegaSection;

    return {
      ...result,
      items,
      message:
        items.length > 0
          ? `${sectionLabel} — ${items.length} item${items.length === 1 ? "" : "s"} (last ${prefs.megaLookback})`
          : `No items found for ${sectionLabel} in the last ${prefs.megaLookback} entries.`,
    };
  }

  if (result.provider === "mixlr") {
    const sortedItems = sortItemsByRecordedDateDesc(result.items, getSourceScanItemDateToken);
    const items = sortedItems.slice(0, Number(prefs.mixlrLookback));

    return {
      ...result,
      items,
      message:
        items.length > 0
          ? `Showing ${items.length} Mixlr item${items.length === 1 ? "" : "s"} from the last ${prefs.mixlrLookback}.`
          : `No Mixlr items were found for the last ${prefs.mixlrLookback} entries.`,
    };
  }

  if (result.provider !== "livemasjid") {
    return result;
  }

  const scopedLiveMasjidDates = getScopedLiveMasjidDates(result.items, prefs.liveMasjidLookbackDays);
  const itemsWithinLookback = result.items.filter((item) => {
    const recordedDate = normalizeDateForMatch(item.recordedAt);
    return recordedDate ? scopedLiveMasjidDates.includes(recordedDate) : false;
  });
  const items =
    prefs.selectedLiveMasjidDate === "all"
      ? itemsWithinLookback
      : itemsWithinLookback.filter(
          (item) => normalizeDateForMatch(item.recordedAt) === prefs.selectedLiveMasjidDate,
        );

  return {
    ...result,
    items,
    message:
      items.length > 0
        ? `Showing ${items.length} Live Masjid item${items.length === 1 ? "" : "s"} from the latest ${prefs.liveMasjidLookbackDays} day${prefs.liveMasjidLookbackDays === "1" ? "" : "s"}${prefs.selectedLiveMasjidDate !== "all" ? ` for ${formatDateBadge(prefs.selectedLiveMasjidDate)}` : ""}.`
        : `No Live Masjid items were found for the selected ${prefs.selectedLiveMasjidDate === "all" ? "day range" : "date filter"}.`,
  };
};

export const applySourceDisplayFilters = (
  results: SourceScanSummary[],
  prefs: SourceDisplayFilterPrefs,
): SourceScanSummary[] => results.map((result) => applySourceDisplayFilter(result, prefs));

export const getSourceDisplayContext = (
  provider: string,
  prefs: SourceDisplayFilterPrefs,
  result?: SourceScanSummary,
): string => {
  if (provider === "livemasjid") {
    const distinctDays = countDistinctLiveMasjidDays(result?.items ?? []);
    if (distinctDays > 0) {
      return `Latest ${distinctDays} day${distinctDays === 1 ? "" : "s"}`;
    }

    const lookback = prefs.liveMasjidLookbackDays;
    return `Latest ${lookback} day${lookback === "1" ? "" : "s"}`;
  }

  if (provider === "masjid-site") {
    const distinctDays = countDistinctMasjidSiteDays(result?.items ?? []);
    const dayLabel =
      distinctDays > 0
        ? `${distinctDays} day${distinctDays === 1 ? "" : "s"}`
        : `${prefs.masjidSiteLookbackDays} day${prefs.masjidSiteLookbackDays === "1" ? "" : "s"}`;
    return `${prefs.selectedMasjidSiteSection} · Last ${dayLabel}`;
  }

  if (provider === "mega-drive") {
    const sectionLabel = prefs.selectedMegaSection === "all" ? "All sections" : prefs.selectedMegaSection;
    return `${sectionLabel} · Last ${prefs.megaLookback} entries`;
  }

  if (provider === "mixlr") {
    if (result?.transport === "snapshot") {
      return "Browser snapshot";
    }
    return `Last ${prefs.mixlrLookback} entries`;
  }

  return result?.message ?? "Run a scan to load data";
};

export const countFilteredItemStates = (result?: SourceScanSummary) => {
  const items = result?.items ?? [];
  const existingCount = items.filter((item) => item.state === "duplicate").length;
  const newCount = items.filter((item) => item.state === "new").length;

  return {
    total: items.length,
    existingCount,
    newCount,
  };
};
