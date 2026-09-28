export type ImportRowAction = "import" | "review" | "published" | "loading";

/**
 * Import publishes. A lecture already matched on Captivate must not take that button.
 * Review is only for a new lecture that still needs a speaker or category.
 */
export const importRowAction = (
  item: { state?: "new" | "duplicate"; matchReason?: string },
  ready: boolean,
): ImportRowAction => {
  if (item.state === "duplicate") {
    return item.matchReason ? "published" : "loading";
  }
  return ready ? "import" : "review";
};
