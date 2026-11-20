/**
 * Decides how many upload containers a night needs.
 * One container finishes about three lectures before it must stop for the email.
 * A bigger list is split so Morning, Shubguzari, and Jumuah can upload together.
 */

export const publishGroupOf = (item, metadata = {}) => {
  const blob = `${metadata.category || ""} ${metadata.album || ""} ${item?.section || ""} ${item?.title || ""}`.toLowerCase();
  if (/jumuah|jummah|jummuah/.test(blob)) return "jumuah";
  if (/shub|after\s*as|after\s*maghrib|haya|saturday|after\s*fajr/.test(blob)) return "shubguzari";
  if (/morning|fajr/.test(blob)) return "morning";
  return "other";
};

export const containersForCounts = (counts = {}) => {
  const morning = Number(counts.morning) || 0;
  const shubguzari = Number(counts.shubguzari) || 0;
  const jumuah = Number(counts.jumuah) || 0;
  const other = Number(counts.other) || 0;
  const total = morning + shubguzari + jumuah + other;
  if (total <= 0) return [];
  if (total <= 3) return ["all"];
  if (total <= 10) {
    const split = [];
    if (morning + jumuah + other > 0) split.push("main");
    if (shubguzari > 0) split.push("shubguzari");
    return split.length ? split : ["all"];
  }
  const split = [];
  if (morning + other > 0) split.push("morning");
  if (shubguzari > 0) split.push("shubguzari");
  if (jumuah > 0) split.push("jumuah");
  return split.length ? split : ["all"];
};

export const itemInContainer = (group, container) => {
  if (!container || container === "all") return true;
  if (container === "main") return group !== "shubguzari";
  if (container === "morning") return group === "morning" || group === "other";
  return group === container;
};
