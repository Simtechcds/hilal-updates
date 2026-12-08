/**
 * Lectures the automatic run uploaded, waiting for a person to listen.
 * Approve hides a card. Re-publish sends the same file again and keeps it here.
 * Approved cards stay in the file so a later search can open an older upload.
 */

import { readJson, resolveFromRoot, writeJson } from "./captivate/shared.js";
import { preferRicherPublishedRow, serializeMailPubs } from "./publish-mail-destinations.js";

export const AUTO_PUBLISH_REVIEW_PATH = resolveFromRoot("data", "auto-publish-review.json");
const REVIEW_LIMIT = 200;

const RUN_ROW_LIMIT = 80;

const readState = async (filePath) => {
  try {
    const data = await readJson(filePath);
    return {
      items: Array.isArray(data?.items) ? data.items : [],
      run: data?.run && typeof data.run === "object" ? data.run : null,
      report: data?.report && typeof data.report === "object" ? data.report : null,
    };
  } catch {
    return { items: [], run: null, report: null };
  }
};

const writeState = async (filePath, items) => {
  const current = await readState(filePath);
  await writeJson(filePath, {
    items: items.slice(0, REVIEW_LIMIT),
    run: current.run,
    report: current.report,
  });
};

const cleanRunRow = (row) => {
  const title = String(row?.title || "").trim().slice(0, 180);
  if (!title) return null;
  const pubs = serializeMailPubs(row?.pubs);
  return {
    title,
    source: String(row?.source || "").trim().slice(0, 80),
    reason: String(row?.reason || "").trim().slice(0, 180),
    category: String(row?.category || "").trim().slice(0, 80),
    ...(pubs.length ? { pubs } : {}),
  };
};

const upsertUpdatedRow = (rows, incoming) => {
  const title = String(incoming?.title || "").trim();
  if (!title) return rows;
  const index = rows.findIndex((row) => row.title === title);
  if (index < 0) {
    rows.push(incoming);
    return rows;
  }
  const richer = preferRicherPublishedRow(rows[index], incoming);
  rows[index] = {
    ...rows[index],
    ...incoming,
    source: richer?.source || incoming.source || rows[index].source,
    category: richer?.category || incoming.category || rows[index].category,
    pubs: richer?.pubs || incoming.pubs || rows[index].pubs,
  };
  return rows;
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

/** What one upload container sends to the site: the saved cards and the run list. */
export const publishReportFields = (saved) => ({
  items: Array.isArray(saved?.items) ? saved.items : [],
  updated: Array.isArray(saved?.run?.updated) ? saved.run.updated : [],
  notUpdated: Array.isArray(saved?.run?.notUpdated) ? saved.run.notUpdated : [],
});

/** Latest automatic run: what was published, and what was left with a reason. */
export const recordAutoRun = async (
  { updated = [], notUpdated = [], stoppedForCutoff = false, append = false } = {},
  filePath = AUTO_PUBLISH_REVIEW_PATH,
) => {
  const state = await readState(filePath);
  const incomingUpdated = updated.map(cleanRunRow).filter(Boolean);
  const kept = append && state.run ? [...(state.run.updated || [])] : [];
  for (const row of incomingUpdated) {
    upsertUpdatedRow(kept, row);
  }
  const run = {
    at: new Date().toISOString(),
    stoppedForCutoff: Boolean(stoppedForCutoff),
    updated: kept.slice(-RUN_ROW_LIMIT),
    notUpdated: notUpdated.map(cleanRunRow).filter(Boolean).slice(0, RUN_ROW_LIMIT),
  };
  await writeJson(filePath, {
    items: state.items.slice(0, REVIEW_LIMIT),
    run,
    report: state.report,
  });
  return run;
};

/**
 * Modal containers publish in parallel and each sends its own result.
 * This folds them into one file. The published email waits until every
 * container is finished, so follow-up passes are included in one full list.
 */
export const mergePublishedReport = async (
  {
    planId,
    groups,
    group,
    done = false,
    items = [],
    updated = [],
    notUpdated = [],
    pass = 1,
    emailSent = false,
  } = {},
  filePath = AUTO_PUBLISH_REVIEW_PATH,
) => {
  const state = await readState(filePath);
  const samePlan = Boolean(planId) && state.report?.planId === planId;
  const report = samePlan
    ? { ...state.report, done: { ...(state.report.done || {}) } }
    : { planId: planId || "", groups: [], done: {}, emailed: false, emailedCount: 0 };
  if (Array.isArray(groups) && groups.length) report.groups = groups.map((name) => String(name));
  if (group) report.done[group] = { done: Boolean(done), pass: Number(pass) || 1 };

  const byId = new Map((state.items || []).map((item) => [item.id, item]));
  for (const item of items) {
    if (item?.id) byId.set(item.id, item);
  }

  const updatedRows = samePlan ? [...(state.run?.updated || [])] : [];
  const incomingUpdated = updated.map(cleanRunRow).filter(Boolean);
  for (const row of incomingUpdated) {
    upsertUpdatedRow(updatedRows, row);
  }
  const updatedTitles = new Set(updatedRows.map((row) => row.title));

  const incomingLeft = notUpdated.map(cleanRunRow).filter(Boolean);
  const left = [];
  const leftSeen = new Set();
  const previousLeft = samePlan ? state.run?.notUpdated || [] : [];
  for (const row of [...previousLeft, ...incomingLeft]) {
    if (!row?.title || updatedTitles.has(row.title) || leftSeen.has(row.title)) continue;
    leftSeen.add(row.title);
    left.push(row);
  }

  // Only after Resend actually accepts the mail. A failed send must stay open for a retry.
  if (emailSent && planId && report.planId === planId) {
    report.emailed = true;
    report.emailedCount = updatedRows.length;
  }

  const run = {
    at: new Date().toISOString(),
    stoppedForCutoff: left.some((row) => /still waiting|stopped so the run can send/i.test(row.reason || "")),
    updated: updatedRows.slice(-RUN_ROW_LIMIT),
    notUpdated: left.slice(0, RUN_ROW_LIMIT),
    pass: Number(pass) || 1,
  };

  const planned = report.groups || [];
  // Wait until every container finished (including follow-up passes), then mail the full list.
  // If more lectures land after an early mail, mail again with the complete night list.
  const allDone = planned.length > 0 && planned.every((name) => report.done[name]?.done === true);
  const emailedCount = Number(report.emailedCount) || 0;
  const mailed =
    allDone && updatedRows.length > 0 && (!report.emailed || updatedRows.length > emailedCount);

  const storedItems = [...byId.values()].slice(0, REVIEW_LIMIT);
  await writeJson(filePath, { items: storedItems, run, report });
  return {
    mailed,
    published: run.updated
      .map((row) =>
        preferRicherPublishedRow(null, {
          title: row.title,
          key: row.title,
          source: row.source || "",
          category: row.category || "",
          pubs: row.pubs,
        }),
      )
      .filter(Boolean),
  };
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

export const noteRepublish = async (id, records, filePath = AUTO_PUBLISH_REVIEW_PATH, edits = {}) => {
  const state = await readState(filePath);
  const item = state.items.find((entry) => entry.id === id);
  if (!item) return null;
  const now = new Date().toISOString();
  item.status = "pending";
  item.publishedAt = now;
  item.republishedAt = now;
  if (edits.title) item.title = String(edits.title).trim();
  if (edits.speaker) item.speaker = String(edits.speaker).trim();
  if (edits.category) {
    item.category = String(edits.category).trim();
    item.album = item.category;
  }
  if (edits.year) item.year = String(edits.year).trim();
  if (edits.audioUrl) item.audioUrl = String(edits.audioUrl).trim();
  item.destinations = summarizeDestinations(records);
  await writeState(filePath, state.items);
  return item;
};
