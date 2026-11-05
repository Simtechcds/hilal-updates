import assert from "node:assert/strict";
import test from "node:test";
import { publishedReviewSplit } from "./published-review-split.ts";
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
