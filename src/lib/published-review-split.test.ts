import assert from "node:assert/strict";
import test from "node:test";
import { publishedReviewSplit, reviewWindow } from "./published-review-split.ts";
import type { SourceScanSummary } from "./audio-sources/types.ts";

const result = (provider: SourceScanSummary["provider"], items: SourceScanSummary["items"]): SourceScanSummary => ({
  sourceName: provider,
  provider,
  scanUrl: "",
  scannedAt: "2026-10-24T00:00:00.000Z",
  transport: "live",
  status: "success",
  message: "",
  items,
});

test("published scan rows show as published and new rows stay unpublished", () => {
  const split = publishedReviewSplit([
    result("mega-drive", [
      { id: "1", title: "Shubguzari • 24 October 2026 - After Fajr", section: "Shubguzari", state: "duplicate", matchReason: "name", recordedAt: "2026-10-24" },
      { id: "2", title: "Shubguzari • 02 October 2026 - After Asr", section: "Shubguzari", state: "new", recordedAt: "2026-10-02" },
      { id: "3", title: "Still loading", section: "Morning", state: "duplicate" },
    ]),
    result("masjid-site", [
      { id: "4", title: "Shubguzari • 24 October 2026 - After Fajr", section: "Fajr", state: "duplicate", matchReason: "name", recordedAt: "2026-10-24" },
    ]),
  ]);

  assert.deepEqual(split.updated.map((row) => row.source), ["Masjid Site · Fajr"]);
  assert.equal(split.notUpdated.length, 1);
  assert.equal(split.notUpdated[0].reason, "Not published");
  assert.equal(split.updated.length, 1);
});

test("auto publish shows about the last month and keeps earlier lectures for load more", () => {
  const now = new Date("2026-11-10T12:00:00.000Z");
  const rows = [
    { title: "Recent", recordedAt: "2026-10-20" },
    { title: "Edge of the month", recordedAt: "2026-10-11" },
    { title: "Just older", recordedAt: "2026-10-10" },
    { title: "No date on the file" },
  ];

  const first = reviewWindow(rows, 1, now);
  assert.deepEqual(first.visible.map((row) => row.title), ["Recent", "Edge of the month", "No date on the file"]);
  assert.equal(first.older, 1);

  const second = reviewWindow(rows, 2, now);
  assert.equal(second.visible.length, 4);
  assert.equal(second.older, 0);
});
