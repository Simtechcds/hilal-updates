import assert from "node:assert/strict";
import test from "node:test";
import { isModalRunDue, nextModalRunAt, normalizeSchedule, parseIntervalMinutes } from "./automation-schedule.js";
import { cleanChange } from "./automation-approval.js";

const at = (iso) => Date.parse(iso);
const ON = { autoProcess: true, autoApprove: true, paused: false };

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

test("every 24 hours runs at the 23:00 wake only, every 12 hours at both", () => {
  const lastRun = at("2026-10-09T21:04:00Z");
  const elevenAm = at("2026-10-10T09:00:30Z");
  const elevenPm = at("2026-10-10T21:00:30Z");
  assert.equal(isModalRunDue({ ...ON, scanInterval: "1440" }, elevenAm, lastRun), false);
  assert.equal(isModalRunDue({ ...ON, scanInterval: "1440" }, elevenPm, lastRun), true);
  assert.equal(isModalRunDue({ ...ON, scanInterval: "720" }, elevenAm, lastRun), true);
});

test("a wake retried within six hours of a run does not run again", () => {
  const schedule = { ...ON, scanInterval: "720" };
  assert.equal(isModalRunDue(schedule, at("2026-10-10T21:30:00Z"), at("2026-10-10T21:04:00Z")), false);
});

test("Modal stays idle when off, paused, or with both switches off", () => {
  const elevenPm = at("2026-10-10T21:00:30Z");
  assert.equal(isModalRunDue({ ...ON, scanInterval: "disabled" }, elevenPm), false);
  assert.equal(isModalRunDue({ ...ON, scanInterval: "720", paused: true }, elevenPm), false);
  assert.equal(isModalRunDue({ scanInterval: "720", autoProcess: false, autoApprove: false }, elevenPm), false);
  assert.equal(nextModalRunAt({ ...ON, scanInterval: "disabled" }, elevenPm), null);
});

test("the next run shown on the dashboard is the next wake that will work", () => {
  const morning = at("2026-10-10T07:50:00Z");
  const lastRunAt = "2026-10-09T21:04:00Z";
  assert.equal(new Date(nextModalRunAt({ ...ON, scanInterval: "1440", lastRunAt }, morning)).toISOString(), "2026-10-10T21:00:00.000Z");
  assert.equal(new Date(nextModalRunAt({ ...ON, scanInterval: "720", lastRunAt }, morning)).toISOString(), "2026-10-10T09:00:00.000Z");
  const lateNight = at("2026-10-10T21:30:00Z");
  assert.equal(new Date(nextModalRunAt({ ...ON, scanInterval: "1440", lastRunAt }, lateNight)).toISOString(), "2026-10-11T21:00:00.000Z");
});

test("Auto-Process asked for without Auto-Scan turns Auto-Scan on", () => {
  assert.deepEqual(cleanChange({ scanInterval: "1440", autoProcess: false, autoApprove: true }), {
    scanInterval: "1440",
    autoProcess: true,
    autoApprove: true,
    paused: false,
  });
});
