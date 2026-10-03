import { readJson, resolveFromRoot, writeJson } from "./captivate/shared.js";

export const SCHEDULE_PATH = resolveFromRoot("data", "automation-schedule.json");

/** Matches the Auto-Scan Interval dropdown in the dashboard. Modal checks at 11am and 11pm SAST. */
export const ALLOWED_SCAN_INTERVALS = new Set(["disabled", "720", "1440"]);
const LEGACY_INTERVALS = { 15: "720", 60: "720", 240: "720", 480: "720" };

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
