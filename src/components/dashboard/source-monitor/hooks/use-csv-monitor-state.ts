import { useMemo, useEffect } from "react";
import { toast } from "@/components/ui/sonner";
import { CSV_CATEGORY_TABS, type CsvCategoryTabId } from "../constants";
import { getCsvCategoryTab } from "../utils";
import type { ExistingAudioScanResult } from "../types";

export const useCsvMonitorState = ({
  existingAudioResultsById,
  selectedCsvCategoryTab,
  setSelectedCsvCategoryTab,
  existingCsvLookback,
  setExistingAudioResults,
}: {
  existingAudioResultsById: Map<string, ExistingAudioScanResult>;
  selectedCsvCategoryTab: CsvCategoryTabId;
  setSelectedCsvCategoryTab: (tab: CsvCategoryTabId) => void;
  existingCsvLookback: string;
  setExistingAudioResults: React.Dispatch<React.SetStateAction<ExistingAudioScanResult[]>>;
}) => {
  const csvExistingAudioResult = existingAudioResultsById.get("csv-source");

  const csvCategoryTabCounts = useMemo(() => {
    const counts = new Map<CsvCategoryTabId, number>();

    CSV_CATEGORY_TABS.forEach((tab) => counts.set(tab.id, 0));
    (csvExistingAudioResult?.items ?? []).forEach((item) => {
      const tabId = getCsvCategoryTab(item.category);
      counts.set(tabId, (counts.get(tabId) ?? 0) + 1);
    });

    return counts;
  }, [csvExistingAudioResult?.items]);

  const getCsvCategoryTabCount = (tabId: CsvCategoryTabId) => csvCategoryTabCounts.get(tabId) ?? 0;

  const visibleCsvItemsForTab = useMemo(
    () =>
      (csvExistingAudioResult?.items ?? [])
        .filter((item) => getCsvCategoryTab(item.category) === selectedCsvCategoryTab)
        .sort((left, right) => (right.date ?? "").localeCompare(left.date ?? ""))
        .slice(0, Number(existingCsvLookback)),
    [csvExistingAudioResult?.items, existingCsvLookback, selectedCsvCategoryTab],
  );

  useEffect(() => {
    if ((csvCategoryTabCounts.get(selectedCsvCategoryTab) ?? 0) > 0) {
      return;
    }

    const nextTab = CSV_CATEGORY_TABS.find((tab) => (csvCategoryTabCounts.get(tab.id) ?? 0) > 0);
    if (nextTab) {
      setSelectedCsvCategoryTab(nextTab.id);
    }
  }, [csvCategoryTabCounts, selectedCsvCategoryTab, setSelectedCsvCategoryTab]);

  const clearCsvExistingAudioResult = () => {
    setExistingAudioResults((current) => current.filter((result) => result.id !== "csv-source"));
    toast.success("CSV preview cleared");
  };

  return {
    csvExistingAudioResult,
    csvCategoryTabCounts,
    getCsvCategoryTabCount,
    visibleCsvItemsForTab,
    clearCsvExistingAudioResult,
  };
};
