import { readJson, resolveFromRoot, writeJson } from "./captivate/shared.js";

export const SCHEDULE_PATH = resolveFromRoot("data", "automation-schedule.json");

/** Matches the Auto-Scan Interval dropdown in the dashboard. */
export const ALLOWED_SCAN_INTERVALS = new Set(["disabled", "15", "60", "240", "480", "720", "1440"]);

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

export const normalizeSchedule = (input = {}) => {
  const base = defaultSchedule();
  const scanInterval = ALLOWED_SCAN_INTERVALS.has(String(input.scanInterval))
    ? String(input.scanInterval)
    : base.scanInterval;

  return {
    scanInterval,
    autoProcess: Boolean(input.autoProcess),
    autoApprove: Boolean(input.autoApprove),
    paused: Boolean(input.paused),
    lastRunAt: typeof input.lastRunAt === "string" && input.lastRunAt.trim() ? input.lastRunAt : null,
    updatedAt: new Date().toISOString(),
  };
};

export const readAutomationSchedule = async () => {
  try {
    return normalizeSchedule(await readJson(SCHEDULE_PATH));
  } catch {
    return defaultSchedule();
  }
};

export const writeAutomationSchedule = async (schedule) => {
  const normalized = normalizeSchedule(schedule);
  await writeJson(SCHEDULE_PATH, normalized);
  return normalized;
};
