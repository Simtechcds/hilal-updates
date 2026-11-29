/**
 * One upload container per night.
 * Splitting into parallel containers left incomplete emails and missed follow-ups.
 */

export const publishGroupOf = (item, metadata = {}) => {
  const blob = `${metadata.category || ""} ${metadata.album || ""} ${item?.section || ""} ${item?.title || ""}`.toLowerCase();
  if (/jumuah|jummah|jummuah/.test(blob)) return "jumuah";
  if (/shub|after\s*as|after\s*maghrib|haya|saturday|after\s*fajr/.test(blob)) return "shubguzari";
  if (/morning|fajr/.test(blob)) return "morning";
  return "other";
};

/** Always one container when there is work. */
export const containersForCounts = (counts = {}) => {
  const morning = Number(counts.morning) || 0;
  const shubguzari = Number(counts.shubguzari) || 0;
  const jumuah = Number(counts.jumuah) || 0;
  const other = Number(counts.other) || 0;
  const total = morning + shubguzari + jumuah + other;
  return total > 0 ? ["all"] : [];
};

export const itemInContainer = (group, container) => {
  if (!container || container === "all") return true;
  if (container === "main") return group !== "shubguzari";
  if (container === "morning") return group === "morning" || group === "other";
  return group === container;
};
