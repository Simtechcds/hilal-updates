import { readJson, resolveFromRoot, writeJson } from "./captivate/shared.js";

export const SCHEDULE_PATH = resolveFromRoot("data", "automation-schedule.json");

/** The dashboard's choices. Modal wakes at 11:00 and 23:00 SAST (modal/hilal_auto.py). */
export const ALLOWED_SCAN_INTERVALS = new Set(["disabled", "720", "1440"]);
const LEGACY_INTERVALS = { 15: "720", 60: "720", 240: "720", 480: "720" };

/** Which Modal wakes do work for each choice. Keep in step with the cron in modal/hilal_auto.py. */
export const RUN_HOURS_BY_INTERVAL = { 720: [11, 23], 1440: [23] };

/** The settings a person may change. lastRunAt and updatedAt belong to the worker. */
export const SCHEDULE_SETTING_KEYS = ["scanInterval", "autoProcess", "autoApprove", "paused"];

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
// South Africa has no daylight saving.
const SAST_OFFSET_MS = 2 * HOUR_MS;
// A wake retried or restarted inside the same slot must not run twice.
const MIN_GAP_MS = 6 * HOUR_MS;

const defaultSchedule = () => ({
  scanInterval: "disabled",
  autoProcess: false,
  autoApprove: false,
  paused: false,
  lastRunAt: null,
  updatedAt: null,
});

export const parseIntervalMinutes = (scanInterval) => {
  if (!ALLOWED_SCAN_INTERVALS.has(String(scanInterval)) || scanInterval === "disabled") {
    return null;
  }

  const minutes = Number(scanInterval);
  return Number.isFinite(minutes) && minutes > 0 ? minutes : null;
};

export const normalizeSchedule = (input = {}, { stamp = true } = {}) => {
  const base = defaultSchedule();
  const requested = LEGACY_INTERVALS[String(input.scanInterval)] ?? String(input.scanInterval);
  const scanInterval = ALLOWED_SCAN_INTERVALS.has(requested) ? requested : base.scanInterval;
  const storedUpdatedAt = typeof input.updatedAt === "string" && input.updatedAt ? input.updatedAt : null;

  return {
    scanInterval,
    autoProcess: Boolean(input.autoProcess),
    autoApprove: Boolean(input.autoApprove),
    paused: Boolean(input.paused),
    lastRunAt: typeof input.lastRunAt === "string" && input.lastRunAt.trim() ? input.lastRunAt : null,
    updatedAt: stamp ? new Date().toISOString() : storedUpdatedAt,
  };
};

export const sastHour = (ms) => new Date(ms + SAST_OFFSET_MS).getUTCHours();

/** Modal does nothing on this schedule: no interval, paused, or both switches off. */
const isIdle = (schedule) =>
  !RUN_HOURS_BY_INTERVAL[schedule?.scanInterval] || schedule.paused || !(schedule.autoProcess || schedule.autoApprove);

/** True when a Modal wake at `now` should scan. `lastRunMs` is the latest finished run. */
export const isModalRunDue = (schedule, now = Date.now(), lastRunMs = null) => {
  if (isIdle(schedule)) return false;
  if (!RUN_HOURS_BY_INTERVAL[schedule.scanInterval].includes(sastHour(now))) return false;
  return !Number.isFinite(lastRunMs) || now - lastRunMs >= MIN_GAP_MS;
};

/** The next Modal wake that will scan, in ms, or null when Modal stays idle. */
export const nextModalRunAt = (schedule, now = Date.now()) => {
  if (isIdle(schedule)) return null;
  const hours = RUN_HOURS_BY_INTERVAL[schedule.scanInterval];
  const lastRunMs = Date.parse(schedule.lastRunAt || "");
  const sastMidnight = Math.floor((now + SAST_OFFSET_MS) / DAY_MS) * DAY_MS - SAST_OFFSET_MS;

  for (let day = 0; day < 3; day += 1) {
    for (const hour of hours) {
      const at = sastMidnight + day * DAY_MS + hour * HOUR_MS;
      if (at <= now) continue;
      if (Number.isFinite(lastRunMs) && at - lastRunMs < MIN_GAP_MS) continue;
      return at;
    }
  }
  return null;
};

/** A missing file (for example after a Railway redeploy) returns updatedAt: null. */
export const readAutomationSchedule = async () => {
  try {
    return normalizeSchedule(await readJson(SCHEDULE_PATH), { stamp: false });
  } catch {
    return defaultSchedule();
  }
};

export const writeAutomationSchedule = async (schedule) => {
  const normalized = normalizeSchedule(schedule);
  await writeJson(SCHEDULE_PATH, normalized);
  return normalized;
};
