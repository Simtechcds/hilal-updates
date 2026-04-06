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
