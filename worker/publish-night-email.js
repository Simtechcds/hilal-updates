/**
 * One published email for the whole night: every lecture from every
 * finished upload container. Modal can send this even when the site
 * still has an older mail rule.
 */

import { enrichPublishedMailItem, preferRicherPublishedRow } from "./publish-mail-destinations.js";

export const nightPublishedFromReviews = (reviews = {}) => {
  const byTitle = new Map();
  for (const review of Object.values(reviews)) {
    for (const row of Array.isArray(review?.run?.updated) ? review.run.updated : []) {
      const title = String(row?.title || "").trim();
      if (!title) continue;
      const next = enrichPublishedMailItem({
        title,
        key: title,
        source: row?.source,
        category: row?.category,
        pubs: row?.pubs,
      });
      if (!next) continue;
      byTitle.set(title, preferRicherPublishedRow(byTitle.get(title), next));
    }
  }
  return [...byTitle.values()];
};

/** True when every planned container for this plan has finished its last pass. */
export const allPlanContainersDone = ({ plan, statuses = {} }) => {
  const planId = String(plan?.planId || "").trim();
  const containers = Array.isArray(plan?.containers) ? plan.containers.map((name) => String(name)) : [];
  if (!planId || containers.length === 0) return false;
  return containers.every((group) => {
    const status = statuses[group];
    return status?.planId === planId && status.done === true && Boolean(status.finishedAt);
  });
};

/** Mail again when the night list grew after an earlier partial send. */
export const shouldSendNightPublished = ({ published = [], mailedCount = 0 } = {}) =>
  published.length > 0 && published.length > (Number(mailedCount) || 0);
