/**
 * One auto-process check. Modal wakes this every 15 minutes.
 * It runs the publish cycle only when the dashboard interval is due.
 *
 * The dashboard writes the interval to /api/automation-schedule.
 * Set HILAL_API_BASE_URL so this process reads that file from Railway.
 */
import fs from "node:fs/promises";
import "./load-env.js";
import { readJson, resolveFromRoot } from "./captivate/shared.js";
import { parseIntervalMinutes } from "./automation-schedule.js";
import { runAutoScanCycle } from "./server-cron.js";
import { log, logError } from "./worker-logger.js";

const LOCK_PATH = resolveFromRoot("data", "auto-scan.lock");
const STATE_PATH = resolveFromRoot("data", "auto-scan-state.json");
const LOCK_STALE_MS = 50 * 60 * 1000;

const apiBase = () => (process.env.HILAL_API_BASE_URL || "").trim().replace(/\/+$/, "");

const apiHeaders = (json = false) => {
  const headers = {};
  if (json) {
    headers["Content-Type"] = "application/json";
  }
  const secret = (process.env.API_SECRET || "").trim();
  if (secret) {
    headers.Authorization = `Bearer ${secret}`;
  }
  return headers;
};

const fetchRemoteSchedule = async () => {
  const base = apiBase();
  if (!base) {
    return null;
  }

  const response = await fetch(`${base}/api/automation-schedule`, { headers: apiHeaders() });
  if (!response.ok) {
    throw new Error(`Schedule request failed (${response.status})`);
  }

  const payload = await response.json();
  return payload.schedule ?? null;
};

const readLastScanAt = async () => {
  try {
    const state = await readJson(STATE_PATH);
    return typeof state.lastScanAt === "string" ? state.lastScanAt : null;
  } catch {
    return null;
  }
};

const latestTimestamp = (...values) => {
  const times = values
    .map((value) => (typeof value === "string" ? Date.parse(value) : NaN))
    .filter((value) => Number.isFinite(value));

  if (times.length === 0) {
    return null;
  }

  return Math.max(...times);
};

const acquireLock = async () => {
  await fs.mkdir(resolveFromRoot("data"), { recursive: true });

  try {
    const handle = await fs.open(LOCK_PATH, "wx");
    await handle.writeFile(new Date().toISOString());
    await handle.close();
    return true;
  } catch (error) {
    if (error?.code !== "EEXIST") {
      throw error;
    }
  }

  const stat = await fs.stat(LOCK_PATH).catch(() => null);
  if (stat && Date.now() - stat.mtimeMs > LOCK_STALE_MS) {
    await fs.rm(LOCK_PATH, { force: true });
    return acquireLock();
  }

  return false;
};

const releaseLock = async () => {
  await fs.rm(LOCK_PATH, { force: true });
};

const rememberLastRun = async (lastRunAt) => {
  const base = apiBase();
  if (!base) {
    return;
  }

  const response = await fetch(`${base}/api/automation-schedule`, {
    method: "POST",
    headers: apiHeaders(true),
    body: JSON.stringify({ lastRunAt }),
  });

  if (!response.ok) {
    throw new Error(`Could not store last run (${response.status})`);
  }
};

const main = async () => {
  let schedule;
  try {
    schedule = await fetchRemoteSchedule();
  } catch (error) {
    logError(`[Auto-Scan] ${error.message}`);
    return;
  }

  if (!schedule) {
    const { readAutomationSchedule } = await import("./automation-schedule.js");
    schedule = await readAutomationSchedule();
  }

  const minutes = parseIntervalMinutes(schedule.scanInterval);
  if (!minutes) {
    log("[Auto-Scan] Dashboard interval is disabled. Skipping.");
    return;
  }

  if (schedule.paused) {
    log(`[Auto-Scan] Paused in the dashboard. Interval stays ${minutes} min.`);
    return;
  }

  if (!schedule.autoApprove) {
    log(`[Auto-Scan] Auto-Process is off. Interval is ${minutes} min, nothing published.`);
    return;
  }

  const lastRunMs = latestTimestamp(schedule.lastRunAt, await readLastScanAt());
  if (lastRunMs) {
    const intervalMs = minutes * 60 * 1000;
    const elapsed = Date.now() - lastRunMs;
    if (elapsed < intervalMs) {
      const waitMin = Math.max(1, Math.ceil((intervalMs - elapsed) / 60000));
      log(`[Auto-Scan] Not due. Dashboard interval is ${minutes} min, about ${waitMin} min left.`);
      return;
    }
  }

  const locked = await acquireLock();
  if (!locked) {
    log("[Auto-Scan] Another run is still in progress. Skipping.");
    return;
  }

  try {
    log(`[Auto-Scan] Dashboard interval is ${minutes} min. Starting publish cycle.`);
    await runAutoScanCycle({ forceEnabled: true });
    await rememberLastRun(new Date().toISOString());
  } finally {
    await releaseLock();
  }
};

main().catch((error) => {
  logError(`[Auto-Scan] ${error.message}`);
  process.exitCode = 1;
});
