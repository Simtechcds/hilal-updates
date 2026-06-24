import { useState } from "react";
import type { CsvCategoryTabId, RssFeedTabId } from "./constants";
import type { MasjidSiteSectionLabel } from "./types";

export const useSourceFilterState = () => {
  const [newSourceFilter, setNewSourceFilter] = useState<string>("all");
  const [existingSourceFilter, setExistingSourceFilter] = useState<string>("all");
  const [selectedRssFeedTab, setSelectedRssFeedTab] = useState<RssFeedTabId>("morning");
  const [selectedCsvCategoryTab, setSelectedCsvCategoryTab] = useState<CsvCategoryTabId>("morning");
  const [selectedMasjidSiteSection, setSelectedMasjidSiteSection] = useState<MasjidSiteSectionLabel>("Fajr");
  const [masjidSiteLookbackDays, setMasjidSiteLookbackDays] = useState("5");
  const [selectedMasjidSiteDate, setSelectedMasjidSiteDate] = useState<string>("all");
  const [liveMasjidLookbackDays, setLiveMasjidLookbackDays] = useState("7");
  const [selectedLiveMasjidDate, setSelectedLiveMasjidDate] = useState<string>("all");
  const [selectedMegaSection, setSelectedMegaSection] = useState<string>("all");
  const [megaLookback, setMegaLookback] = useState("5");
  const [mixlrLookback, setMixlrLookback] = useState("5");
  const [existingCsvLookback, setExistingCsvLookback] = useState("5");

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
