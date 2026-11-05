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
