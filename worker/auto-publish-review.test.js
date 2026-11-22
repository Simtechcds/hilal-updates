import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  approveAutoPublishCard,
  noteRepublish,
  pendingAutoPublishCards,
  readAutoPublishReview,
  mergePublishedReport,
  publishReportFields,
  recordAutoPublished,
  recordAutoRun,
  searchAutoPublishCards,
} from "./auto-publish-review.js";

const tempFile = async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "auto-review-"));
  return path.join(dir, "review.json");
};

const sample = (title) => ({
  metadata: {
    title,
    speaker: "Moulana Test",
    category: "After Asr",
    album: "After Asr",
    year: "2026",
  },
  audioUrl: "https://example.com/lecture.mp3",
  source: "MEGA · Shubguzari",
  reviewItemId: "auto-1",
  records: [{ destination: "podcast", status: "published", targetLabel: "After Asr" }],
  publishDropbox: true,
  publishCaptivate: true,
});

test("a new auto-published lecture stays pending until it is approved", async () => {
  const filePath = await tempFile();
  const card = await recordAutoPublished(sample("02 October 2026 - After Asr"), filePath);
  assert.equal(card.status, "pending");
  assert.equal(card.category, "After Asr");
  assert.equal(card.destinations[0].destination, "podcast");

  const pending = pendingAutoPublishCards((await readAutoPublishReview(filePath)).items);
  assert.equal(pending.length, 1);

  const approved = await approveAutoPublishCard(card.id, filePath);
  assert.equal(approved.status, "approved");
  assert.equal(pendingAutoPublishCards((await readAutoPublishReview(filePath)).items).length, 0);
  assert.equal((await readAutoPublishReview(filePath)).items.length, 1);
});

test("search can still find an approved lecture by title", async () => {
  const filePath = await tempFile();
  const card = await recordAutoPublished(sample("09 October 2026 - Hayaatus Sahaba"), filePath);
  await approveAutoPublishCard(card.id, filePath);
  const stored = (await readAutoPublishReview(filePath)).items;

  assert.equal(searchAutoPublishCards(stored, "").length, 0);
  assert.equal(searchAutoPublishCards(stored, "hayaatus").length, 1);
});

test("re-publish keeps the card pending with the new destination result", async () => {
  const filePath = await tempFile();
  await recordAutoPublished(sample("02 October 2026 - Morning"), filePath);
  const stored = (await readAutoPublishReview(filePath)).items[0];
  const updated = await noteRepublish(
    stored.id,
    [{ destination: "podcast", status: "failed", errorMessage: "Captivate timed out" }],
    filePath,
  );

  assert.equal(updated.status, "pending");
  assert.ok(updated.republishedAt);
  assert.equal(updated.destinations[0].errorMessage, "Captivate timed out");
});

test("the latest run keeps what was updated and what was left", async () => {
  const filePath = await tempFile();
  await recordAutoPublished(sample("02 October 2026 - Morning"), filePath);
  const run = await recordAutoRun(
    {
      updated: [{ title: "02 October 2026 - Morning", source: "MEGA · Morning" }],
      notUpdated: [{ title: "02 October 2026 - After Asr", source: "MEGA · Shubguzari", reason: "Already on Captivate" }],
    },
    filePath,
  );

  assert.equal(run.updated.length, 1);
  assert.equal(run.notUpdated[0].reason, "Already on Captivate");
  const stored = await readAutoPublishReview(filePath);
  assert.equal(stored.items.length, 1);
  assert.equal(stored.run.notUpdated.length, 1);

  await approveAutoPublishCard(stored.items[0].id, filePath);
  assert.equal((await readAutoPublishReview(filePath)).run.updated[0].title, "02 October 2026 - Morning");
});

test("the site report includes the saved lectures so the published email is not empty", async () => {
  const filePath = await tempFile();
  await recordAutoPublished(sample("17 November 2026 - Morning"), filePath);
  await recordAutoRun(
    { updated: [{ title: "17 November 2026 - Morning", source: "Masjid Site" }], notUpdated: [] },
    filePath,
  );
  const fields = publishReportFields(await readAutoPublishReview(filePath));
  assert.equal(fields.items[0].title, "17 November 2026 - Morning");
  assert.equal(fields.updated[0].title, "17 November 2026 - Morning");
  assert.deepEqual(fields.notUpdated, []);
});

test("the published email waits until every container finished so follow-up lectures are included", async () => {
  const filePath = await tempFile();
  await recordAutoRun(
    { updated: [{ title: "09 November 2026 - Morning", source: "Masjid Site" }], notUpdated: [], stoppedForCutoff: true },
    filePath,
  );
  const appended = await recordAutoRun(
    {
      updated: [{ title: "06 November 2026 - After Asr", source: "MEGA" }],
      notUpdated: [],
      stoppedForCutoff: false,
      append: true,
    },
    filePath,
  );
  assert.deepEqual(appended.updated.map((row) => row.title), [
    "09 November 2026 - Morning",
    "06 November 2026 - After Asr",
  ]);

  const planId = "plan-1";
  const first = await mergePublishedReport(
    {
      planId,
      groups: ["main", "shubguzari"],
      group: "main",
      done: true,
      items: [{ id: "card-1", title: "09 November 2026 - Morning", status: "pending" }],
      updated: [{ title: "09 November 2026 - Morning", source: "Masjid Site" }],
    },
    filePath,
  );
  assert.equal(first.mailed, false);

  // Still publishing leftovers — do not mail yet.
  const second = await mergePublishedReport(
    {
      planId,
      groups: ["main", "shubguzari"],
      group: "shubguzari",
      done: false,
      items: [{ id: "card-2", title: "06 November 2026 - After Asr", status: "pending" }],
      updated: [{ title: "06 November 2026 - After Asr", source: "MEGA" }],
    },
    filePath,
  );
  assert.equal(second.mailed, false);
  assert.equal(second.published.length, 2);
  assert.equal((await readAutoPublishReview(filePath)).items.length, 2);

  // Follow-up finished — one email with the full night list.
  const finished = await mergePublishedReport(
    {
      planId,
      groups: ["main", "shubguzari"],
      group: "shubguzari",
      done: true,
      updated: [{ title: "05 November 2026 - After Maghrib", source: "MEGA" }],
    },
    filePath,
  );
  assert.equal(finished.mailed, true);
  assert.equal(finished.published.length, 3);
  assert.equal((await readAutoPublishReview(filePath)).report.emailed, false);

  await mergePublishedReport({ planId, emailSent: true }, filePath);
  const afterSend = await readAutoPublishReview(filePath);
  assert.equal(afterSend.report.emailed, true);
  assert.equal(afterSend.report.emailedCount, 3);

  const repeat = await mergePublishedReport(
    { planId, groups: ["main", "shubguzari"], group: "shubguzari", done: true },
    filePath,
  );
  assert.equal(repeat.mailed, false);

  // More lectures after the first mail → send the complete list again.
  const more = await mergePublishedReport(
    {
      planId,
      groups: ["main", "shubguzari"],
      group: "shubguzari",
      done: true,
      updated: [{ title: "04 November 2026 - Hayatus Sahaba", source: "MEGA" }],
    },
    filePath,
  );
  assert.equal(more.mailed, true);
  assert.equal(more.published.length, 4);
});
