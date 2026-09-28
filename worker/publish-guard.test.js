import assert from "node:assert/strict";
import test from "node:test";
import { catalogueKeysFromFeed, publishedCatalogueStatus } from "./published-catalogue.js";
import { autoPublishStep, mailablePublishedItem, mentionInFoundMail, programmeCategory } from "./publish-guard.js";
import { importRowAction } from "../src/lib/import-row-action.ts";

const morningFile = {
  title: "Fajr • 25-September-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3",
  section: "Fajr",
  recordedAt: "2026-09-25",
  audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/09/25-september-2026-morning-discourses-moulana-a.s-khatani.mp3",
};

const juneJumuah = {
  title: "Jumuah • 12-June-2026-Jummuah-Moulana-A.S-Khatani.mp3",
  section: "Jumuah",
  recordedAt: "2026-06-12",
  audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/06/12-june-2026-jummuah-moulana-a.s-khatani.mp3",
};

const jumuahFeed = `
<rss><channel>
  <item>
    <title>Turning to Allah by ML A.S Khatani</title>
    <pubDate>Fri, 12 Jun 2026 13:00:00 +0200</pubDate>
  </item>
</channel></rss>`;

const morningFeed = `
<rss><channel>
  <item>
    <title>25 September 2026 - Morning Discourses - Moulana A.S Khatani</title>
    <pubDate>Fri, 25 Sep 2026 06:00:00 +0200</pubDate>
  </item>
</channel></rss>`;

test("Fajr morning page is the Morning programme, not a Fajr show", () => {
  assert.equal(programmeCategory("Fajr", morningFile), "Morning");
});

test("a topic-titled Jumuah episode still matches the June filename by lecture day", () => {
  const catalogue = {
    keys: catalogueKeysFromFeed(jumuahFeed, "jumuah"),
    failed: new Set(),
  };
  assert.equal(publishedCatalogueStatus(catalogue, juneJumuah, { category: "Jumuah" }), "published");
  assert.equal(autoPublishStep("published"), "skip-already");
  assert.equal(mentionInFoundMail("published"), false);
});

test("25 September morning already on the Morning feed is not mailed or uploaded", () => {
  const catalogue = {
    keys: catalogueKeysFromFeed(morningFeed, "morning"),
    failed: new Set(),
  };
  const status = publishedCatalogueStatus(catalogue, morningFile, { category: "Morning" });
  assert.equal(status, "published");
  assert.equal(autoPublishStep(status), "skip-already");
  assert.equal(mentionInFoundMail(status), false);
});

test("a failed Captivate publish is left out of the mail even if Dropbox uploaded", () => {
  const mailed = mailablePublishedItem({
    publishCaptivate: true,
    title: "25 September 2026 - Morning Discourses - Moulana A.S Khatani",
    key: morningFile.audioUrl,
    records: [
      { destination: "cloudDrive", status: "published" },
      { destination: "podcast", status: "failed", errorMessage: "No Captivate feed mapping found for album \"Fajr\"" },
    ],
  });
  assert.equal(mailed, null);
});

test("the mail lists a lecture only after Captivate status is published", () => {
  const mailed = mailablePublishedItem({
    publishCaptivate: true,
    title: "26 September 2026 - Morning Discourses - Moulana Test",
    key: "https://example.com/new.mp3",
    records: [{ destination: "podcast", status: "published" }],
  });
  assert.deepEqual(mailed, {
    title: "26 September 2026 - Morning Discourses - Moulana Test",
    key: "https://example.com/new.mp3",
  });
});

test("Import does not offer Import for a lecture already on Captivate", () => {
  assert.equal(importRowAction({ state: "duplicate", matchReason: "date-category-name" }, true), "published");
  assert.equal(importRowAction({ state: "new" }, true), "import");
  assert.equal(importRowAction({ state: "new" }, false), "review");
});
