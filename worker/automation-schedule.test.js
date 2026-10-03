import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSchedule, parseIntervalMinutes } from "./automation-schedule.js";

test("the old shorter intervals run every 12 hours", () => {
  for (const old of ["15", "60", "240", "480"]) {
    assert.equal(normalizeSchedule({ scanInterval: old }).scanInterval, "720");
    assert.equal(parseIntervalMinutes(old), null);
  }
  assert.equal(parseIntervalMinutes("720"), 720);
  assert.equal(parseIntervalMinutes("1440"), 1440);
});

test("reading keeps the saved time so a wiped file shows as empty", () => {
  const saved = { scanInterval: "1440", autoProcess: true, autoApprove: true, updatedAt: "2026-10-03T08:00:00.000Z" };
  assert.equal(normalizeSchedule(saved, { stamp: false }).updatedAt, saved.updatedAt);
  assert.equal(normalizeSchedule({}, { stamp: false }).updatedAt, null);
  assert.notEqual(normalizeSchedule(saved).updatedAt, saved.updatedAt);
});
