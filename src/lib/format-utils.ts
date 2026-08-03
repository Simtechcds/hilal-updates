// Formatting utility functions

export const formatTimestamp = (value: string) =>
  new Date(value).toLocaleString("en-ZA", {
    dateStyle: "medium",
    timeStyle: "short",
  });

export const formatDateBadge = (value?: string) => {
  if (!value) return undefined;

  const parsedDate = new Date(value);
  if (Number.isNaN(parsedDate.getTime())) return value;

  return parsedDate.toLocaleDateString("en-ZA", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
};

export const pluralize = (count: number, singular: string, plural?: string) =>
  count === 1 ? singular : (plural || `${singular}s`);

/**
 * Format a date string or Date into "DD Mon YYYY" (en-GB) used across publish UI.
 * e.g. "28 Jun 2026"
 */
export const formatPublishDate = (value: string | Date): string => {
  const d = value instanceof Date ? value : new Date(value);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

/**
 * Format a date string or Date into "HH:MM" time (en-GB).
 */
export const formatPublishTime = (value: string | Date): string => {
  const d = value instanceof Date ? value : new Date(value);
  return d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
};

// Constructed once at module level — Intl.RelativeTimeFormat is expensive to create
const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

export const formatRelativeTime = (value: string) => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  const diffSeconds = Math.round((parsed.getTime() - Date.now()) / 1000);

  if (Math.abs(diffSeconds) < 60) {
    return rtf.format(diffSeconds, "second");
  }

  const diffMinutes = Math.round(diffSeconds / 60);
  if (Math.abs(diffMinutes) < 60) {
    return rtf.format(diffMinutes, "minute");
  }

  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) {
    return rtf.format(diffHours, "hour");
  }

  const diffDays = Math.round(diffHours / 24);
  if (Math.abs(diffDays) < 7) {
    return rtf.format(diffDays, "day");
  }

  return formatTimestamp(value);
};
