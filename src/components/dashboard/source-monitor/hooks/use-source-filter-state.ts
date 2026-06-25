import { useEffect, useState } from "react";
import type { CsvCategoryTabId, RssFeedTabId } from "../constants";
import type { MasjidSiteSectionLabel } from "../types";
import {
  readSourceFilterPrefs,
  writeSourceFilterPrefs,
} from "@/lib/source-filter-prefs";

export const useSourceFilterState = () => {
  const initialPrefs = readSourceFilterPrefs();

  const [newSourceFilter, setNewSourceFilter] = useState<string>("all");
  const [existingSourceFilter, setExistingSourceFilter] = useState<string>("all");
  const [selectedRssFeedTab, setSelectedRssFeedTab] = useState<RssFeedTabId>("morning");
  const [selectedCsvCategoryTab, setSelectedCsvCategoryTab] = useState<CsvCategoryTabId>("morning");
  const [selectedMasjidSiteSection, setSelectedMasjidSiteSection] = useState<MasjidSiteSectionLabel>(
    initialPrefs.selectedMasjidSiteSection,
  );
  const [masjidSiteLookbackDays, setMasjidSiteLookbackDays] = useState(initialPrefs.masjidSiteLookbackDays);
  const [selectedMasjidSiteDate, setSelectedMasjidSiteDate] = useState(initialPrefs.selectedMasjidSiteDate);
  const [liveMasjidLookbackDays, setLiveMasjidLookbackDays] = useState(initialPrefs.liveMasjidLookbackDays);
  const [selectedLiveMasjidDate, setSelectedLiveMasjidDate] = useState(initialPrefs.selectedLiveMasjidDate);
  const [selectedMegaSection, setSelectedMegaSection] = useState(initialPrefs.selectedMegaSection);
  const [megaLookback, setMegaLookback] = useState(initialPrefs.megaLookback);
  const [mixlrLookback, setMixlrLookback] = useState(initialPrefs.mixlrLookback);
  const [existingCsvLookback, setExistingCsvLookback] = useState("5");

  useEffect(() => {
    writeSourceFilterPrefs({
      selectedMasjidSiteSection,
      masjidSiteLookbackDays,
      selectedMasjidSiteDate,
      liveMasjidLookbackDays,
      selectedLiveMasjidDate,
      selectedMegaSection,
      megaLookback,
      mixlrLookback,
    });
  }, [
    liveMasjidLookbackDays,
    masjidSiteLookbackDays,
    megaLookback,
    mixlrLookback,
    selectedLiveMasjidDate,
    selectedMasjidSiteDate,
    selectedMasjidSiteSection,
    selectedMegaSection,
  ]);

  return {
    newSourceFilter,
    setNewSourceFilter,
    existingSourceFilter,
    setExistingSourceFilter,
    selectedRssFeedTab,
    setSelectedRssFeedTab,
    selectedCsvCategoryTab,
    setSelectedCsvCategoryTab,
    selectedMasjidSiteSection,
    setSelectedMasjidSiteSection,
    masjidSiteLookbackDays,
    setMasjidSiteLookbackDays,
    selectedMasjidSiteDate,
    setSelectedMasjidSiteDate,
    liveMasjidLookbackDays,
    setLiveMasjidLookbackDays,
    selectedLiveMasjidDate,
    setSelectedLiveMasjidDate,
    selectedMegaSection,
    setSelectedMegaSection,
    megaLookback,
    setMegaLookback,
    mixlrLookback,
    setMixlrLookback,
    existingCsvLookback,
    setExistingCsvLookback,
  };
};

export type SourceFilterState = ReturnType<typeof useSourceFilterState>;
