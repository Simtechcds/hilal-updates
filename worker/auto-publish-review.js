/**
 * Lectures the automatic run uploaded, waiting for a person to listen.
 * Approve hides a card. Re-publish sends the same file again and keeps it here.
 * Approved cards stay in the file so a later search can open an older upload.
 */

import { readJson, resolveFromRoot, writeJson } from "./captivate/shared.js";

export const AUTO_PUBLISH_REVIEW_PATH = resolveFromRoot("data", "auto-publish-review.json");
const REVIEW_LIMIT = 200;

const RUN_ROW_LIMIT = 80;

const readState = async (filePath) => {
  try {
    const data = await readJson(filePath);
    return {
      items: Array.isArray(data?.items) ? data.items : [],
      run: data?.run && typeof data.run === "object" ? data.run : null,
    };
  } catch {
    return { items: [], run: null };
  }
};

const writeState = async (filePath, items) => {
  const current = await readState(filePath);
  await writeJson(filePath, { items: items.slice(0, REVIEW_LIMIT), run: current.run });
};

const cleanRunRow = (row) => {
  const title = String(row?.title || "").trim().slice(0, 180);
  if (!title) return null;
  return {
    title,
    source: String(row?.source || "").trim().slice(0, 80),
    reason: String(row?.reason || "").trim().slice(0, 180),
  };
};

export const summarizeDestinations = (records) =>
  (Array.isArray(records) ? records : []).map((record) => ({
    destination: record?.destination || "",
    status: record?.status || "",
    targetLabel: record?.targetLabel || "",
    errorMessage: record?.errorMessage || "",
  }));

export const createAutoPublishCard = ({
  metadata,
  audioUrl,
  source,
  reviewItemId,
  records,
  publishDropbox,
  publishCaptivate,
}) => ({
  id: `auto-review-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
  status: "pending",
  publishedAt: new Date().toISOString(),
  title: String(metadata?.title || "").trim(),
  speaker: String(metadata?.speaker || "").trim(),
  category: String(metadata?.category || "").trim(),
  album: String(metadata?.album || metadata?.category || "").trim(),
  year: String(metadata?.year || "").trim(),
  genre: String(metadata?.genre || "Lecture").trim(),
  audioUrl: String(audioUrl || "").trim(),
  source: String(source || "").trim(),
  reviewItemId: String(reviewItemId || "").trim(),
  publishDropbox: Boolean(publishDropbox),
  publishCaptivate: publishCaptivate !== false,
  destinations: summarizeDestinations(records),
});

export const pendingAutoPublishCards = (items) =>
  (Array.isArray(items) ? items : []).filter((item) => item?.status !== "approved");

/** Later search: match title, speaker, programme, or source across pending and approved cards. */
export const searchAutoPublishCards = (items, query) => {
  const needle = String(query || "").trim().toLowerCase();
  const pool = needle ? items : pendingAutoPublishCards(items);
  if (!needle) return pool;
  return pool.filter((item) =>
    [item.title, item.speaker, item.category, item.album, item.source]
      .join(" ")
      .toLowerCase()
      .includes(needle),
  );
};

export const readAutoPublishReview = async (filePath = AUTO_PUBLISH_REVIEW_PATH) => readState(filePath);

/** Latest automatic run: what was published, and what was left with a reason. */
export const recordAutoRun = async (
  { updated = [], notUpdated = [], stoppedForCutoff = false } = {},
  filePath = AUTO_PUBLISH_REVIEW_PATH,
) => {
  const state = await readState(filePath);
  const run = {
    at: new Date().toISOString(),
    stoppedForCutoff: Boolean(stoppedForCutoff),
    updated: updated.map(cleanRunRow).filter(Boolean).slice(0, RUN_ROW_LIMIT),
    notUpdated: notUpdated.map(cleanRunRow).filter(Boolean).slice(0, RUN_ROW_LIMIT),
  };
  await writeJson(filePath, { items: state.items.slice(0, REVIEW_LIMIT), run });
  return run;
};

export const recordAutoPublished = async (input, filePath = AUTO_PUBLISH_REVIEW_PATH) => {
  const card = createAutoPublishCard(input);
  const state = await readState(filePath);
  await writeState(filePath, [card, ...state.items.filter((item) => item.id !== card.id)]);
  return card;
};

export const approveAutoPublishCard = async (id, filePath = AUTO_PUBLISH_REVIEW_PATH) => {
  const state = await readState(filePath);
  const item = state.items.find((entry) => entry.id === id);
  if (!item) return null;
  if (item.status !== "approved") {
    item.status = "approved";
    item.approvedAt = new Date().toISOString();
    await writeState(filePath, state.items);
  }
  return item;
};

export const noteRepublish = async (id, records, filePath = AUTO_PUBLISH_REVIEW_PATH) => {
  const state = await readState(filePath);
  const item = state.items.find((entry) => entry.id === id);
  if (!item) return null;
  const now = new Date().toISOString();
  item.status = "pending";
  item.publishedAt = now;
  item.republishedAt = now;
  item.destinations = summarizeDestinations(records);
  await writeState(filePath, state.items);
  return item;
};
