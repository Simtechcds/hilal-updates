/**
 * Auto publish only looks at recent lectures.
 * Same length as the Auto publish page's first month (31 days).
 * A lecture with no readable day is left for a manual publish.
 */

import { lectureDateFromText } from "./published-catalogue.js";

export const AUTO_PUBLISH_WINDOW_DAYS = 31;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Lecture day as UTC noon ms, or 0 when the day cannot be read. */
export const lectureStampMs = (item = {}, metadata = {}) => {
  const day =
    lectureDateFromText(item?.recordedAt) ||
    lectureDateFromText(metadata?.title) ||
    lectureDateFromText(item?.title) ||
    lectureDateFromText(item?.audioUrl);
  if (!day) return 0;
  const ms = Date.parse(`${day}T12:00:00Z`);
  return Number.isFinite(ms) ? ms : 0;
};

/** True when the lecture day falls inside the recent auto-publish window. */
export const withinAutoPublishWindow = (item = {}, metadata = {}, now = Date.now()) => {
  const stamp = lectureStampMs(item, metadata);
  if (!stamp) return false;
  if (stamp > now + DAY_MS) return false;
  return now - stamp <= AUTO_PUBLISH_WINDOW_DAYS * DAY_MS;
};
