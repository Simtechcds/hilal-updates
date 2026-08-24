import type { MasjidSiteSectionLabel } from "@/components/dashboard/source-monitor/types";
import { safeStorage } from "@/lib/safe-storage";
import type { SourceDisplayFilterPrefs } from "@/lib/source-display-filters";

const SOURCE_FILTER_PREFS_KEY = "ihilal.source-filter.prefs";

export const DEFAULT_SOURCE_FILTER_PREFS: SourceDisplayFilterPrefs = {
  selectedMasjidSiteSection: "Fajr",
  masjidSiteLookbackDays: "5",
  selectedMasjidSiteDate: "all",
  liveMasjidLookbackDays: "7",
  selectedLiveMasjidDate: "all",
  selectedMegaSection: "all",
  megaLookback: "10",
  mixlrLookback: "5",
};

const isMasjidSiteSection = (value: unknown): value is MasjidSiteSectionLabel =>
  value === "Fajr" ||
  value === "Dhuhr" ||
  value === "Asr" ||
  value === "Maghrib" ||
  value === "Isha" ||
  value === "Jumuah" ||
  value === "Program";

const readString = (value: unknown, fallback: string) =>
  typeof value === "string" && value.length > 0 ? value : fallback;

export const readSourceFilterPrefs = (): SourceDisplayFilterPrefs => {
  const parsed = safeStorage.getJSON<Partial<SourceDisplayFilterPrefs>>(SOURCE_FILTER_PREFS_KEY, {});

  return {
    selectedMasjidSiteSection: isMasjidSiteSection(parsed.selectedMasjidSiteSection)
      ? parsed.selectedMasjidSiteSection
      : DEFAULT_SOURCE_FILTER_PREFS.selectedMasjidSiteSection,
    masjidSiteLookbackDays: readString(
      parsed.masjidSiteLookbackDays,
      DEFAULT_SOURCE_FILTER_PREFS.masjidSiteLookbackDays,
    ),
    selectedMasjidSiteDate: readString(
      parsed.selectedMasjidSiteDate,
      DEFAULT_SOURCE_FILTER_PREFS.selectedMasjidSiteDate,
    ),
    liveMasjidLookbackDays: readString(
      parsed.liveMasjidLookbackDays,
      DEFAULT_SOURCE_FILTER_PREFS.liveMasjidLookbackDays,
    ),
    selectedLiveMasjidDate: readString(
      parsed.selectedLiveMasjidDate,
      DEFAULT_SOURCE_FILTER_PREFS.selectedLiveMasjidDate,
    ),
    selectedMegaSection: readString(
      parsed.selectedMegaSection,
      DEFAULT_SOURCE_FILTER_PREFS.selectedMegaSection,
    ),
    megaLookback: readString(parsed.megaLookback, DEFAULT_SOURCE_FILTER_PREFS.megaLookback),
    mixlrLookback: readString(parsed.mixlrLookback, DEFAULT_SOURCE_FILTER_PREFS.mixlrLookback),
  };
};

export const SOURCE_FILTER_PREFS_CHANGED_EVENT = "ihilal:source-filter-prefs-changed";

export const writeSourceFilterPrefs = (prefs: SourceDisplayFilterPrefs) => {
  safeStorage.setJSON(SOURCE_FILTER_PREFS_KEY, prefs);
  window.dispatchEvent(new CustomEvent(SOURCE_FILTER_PREFS_CHANGED_EVENT));
};
