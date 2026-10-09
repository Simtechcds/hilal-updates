import assert from "node:assert/strict";
import test from "node:test";
import {
  catalogueKeysFromFeed,
  catalogueTitlesFromFeed,
  findDuplicateEpisode,
  publishedCatalogueStatus,
  speakerSurname,
} from "./published-catalogue.js";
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

test("a Tuesday After Fajr Program already on Special is not republished to Saturday Morning", () => {
  const afterFajr = {
    title: "Special • 29-September-2026-After-Fajr-Program-Hajee-Yunus-Ismail.mp3",
    section: "Special",
    recordedAt: "2026-09-29",
    audioUrl: "https://soundupload.co.za/alhilal/wp-content/uploads/2026/09/29-September-2026-After-Fajr-Program-Hajee-Yunus-Ismail.mp3",
  };
  const specialFeed = `<rss><channel><item>
    <title>29 September 2026 - After Fajr Program - Hajee Yunus Ismail</title>
    <pubDate>Tue, 29 Sep 2026 07:00:00 +0200</pubDate>
  </item></channel></rss>`;
  const category = programmeCategory("Saturday Morning", afterFajr);
  assert.equal(category, "Special");
  const catalogue = { keys: catalogueKeysFromFeed(specialFeed, "special"), failed: new Set() };
  assert.equal(autoPublishStep(publishedCatalogueStatus(catalogue, afterFajr, { category })), "skip-already");
});

test("a Saturday After Fajr Bayaan stays on Saturday Morning", () => {
  const saturday = { title: "19-September-2026-After-Fajr-Bayaan-Dr-Siddeeq-Hoosen.mp3", recordedAt: "2026-09-19" };
  assert.equal(programmeCategory("Saturday Morning", saturday), "Saturday Morning");
});

test("an undated Jalsa part already on the Jalsa feed is skipped by title", () => {
  const jalsaFeed = `<rss><channel><item>
    <title>23. Dua By Guest Speaker - Mufti Ebrahim Salejee</title>
    <pubDate>Sun, 01 Feb 2026 10:00:00 +0200</pubDate>
  </item></channel></rss>`;
  const catalogue = { keys: new Set(), titles: catalogueTitlesFromFeed(jalsaFeed), failed: new Set() };
  const part = { title: "23. Dua By Guest Speaker - Mufti Ebrahim Salejee.mp3", section: "Jalsa" };
  assert.equal(autoPublishStep(publishedCatalogueStatus(catalogue, part, { category: "Jalsa" })), "skip-already");
});

test("a lecture with no readable programme or day is never auto-published", () => {
  assert.equal(autoPublishStep("unknown"), "skip-unchecked");
  assert.equal(autoPublishStep("absent"), "publish");
});

test("Process refuses 02 October Jummuah: Captivate has it under a topic title", () => {
  const feed = `<rss><channel><item>
    <title>Qualities of the Successful Believer by ML Muhammad Saley</title>
    <description><![CDATA[<p>02 October 2026 - Qualities of the Successful Believer by ML Muhammad Saley</p>]]></description>
    <pubDate>Fri, 02 Oct 2026 13:00:00 +0200</pubDate>
  </item></channel></rss>`;
  assert.equal(speakerSurname("Moulana Muhammad Saley JHB"), "saley");
  assert.equal(
    findDuplicateEpisode(feed, {
      title: "02 October 2026 - Jummuah - Moulana Muhammad Saley JHB",
      speaker: "Moulana Muhammad Saley JHB",
      date: "2026-10-02",
    }),
    "Qualities of the Successful Believer by ML Muhammad Saley",
  );
});

test("Process still allows a second Special lecture on the same day by another speaker", () => {
  const feed = `<rss><channel><item>
    <title>28 September 2026 - Special Program - Moulana Ebrahim Devla Saheb India</title>
    <pubDate>Mon, 28 Sep 2026 20:00:00 +0200</pubDate>
  </item></channel></rss>`;
  assert.equal(
    findDuplicateEpisode(feed, {
      title: "28 September 2026 - Special Program - Moulana Ahmed Hoosen India",
      speaker: "Moulana Ahmed Hoosen India",
      date: "2026-09-28",
    }),
    null,
  );
});

test("Import does not offer Import for a lecture already on Captivate", () => {
  assert.equal(importRowAction({ state: "duplicate", matchReason: "date-category-name" }, true), "published");
  assert.equal(importRowAction({ state: "new" }, true), "import");
  assert.equal(importRowAction({ state: "new" }, false), "review");
});
