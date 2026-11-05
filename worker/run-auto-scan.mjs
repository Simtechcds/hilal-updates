/**
 * One auto-process check. Modal wakes this at 11:00 and 23:00 SAST.
 * "Every 12 hours" works at both wakes, "Every 24 hours" at 23:00 only.
 * Auto-Scan alone scans and mails what is new; Auto-Process also publishes.
 *
 * The dashboard writes the interval to /api/automation-schedule.
 * Set HILAL_API_BASE_URL so this process reads that file from Railway.
 * Railway loses that file on every deploy, so a copy is kept on the Modal
 * volume and written back when Railway comes up empty.
 */
import fs from "node:fs/promises";
import https from "node:https";
import { URL } from "node:url";
import "./load-env.js";
import { readJson, resolveFromRoot, writeJson } from "./captivate/shared.js";
import { isModalRunDue, normalizeSchedule, parseIntervalMinutes, RUN_HOURS_BY_INTERVAL } from "./automation-schedule.js";
import { runAutoScanCycle } from "./server-cron.js";
import { reportFound, reportPublished, sendDailyReportIfDue } from "./email-report.js";
import { isMegaRefresher, refreshMegaManifest } from "./mega-manifest.js";
import { clearMegaSession, readMegaSession, writeMegaSession } from "./mega-session.js";
import { log, logError } from "./worker-logger.js";
import { withDeadline } from "./run-deadline.js";

/** Modal kills the container at 10 minutes. Leave time to send the email first. */
const EMAIL_RESERVE_MS = 2 * 60 * 1000;
const MODAL_LIMIT_MS = 10 * 60 * 1000;

const LOCK_PATH = resolveFromRoot("data", "auto-scan.lock");
const STATE_PATH = resolveFromRoot("data", "auto-scan-state.json");
const SCHEDULE_BACKUP_PATH = resolveFromRoot("data", "automation-schedule-backup.json");
const LOCK_STALE_MS = 9 * 60 * 1000;
const SCHEDULE_SETTING_KEYS = ["scanInterval", "autoProcess", "autoApprove", "paused", "lastRunAt"];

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

const describeRequestError = (error) => {
  const cause = error?.cause;
  const code = cause?.code || error?.code;
  const detail = cause?.message || error?.message || "request failed";
  return code ? `${detail} (${code})` : detail;
};

const requestJson = (url, { method = "GET", headers = {}, body } = {}) =>
  new Promise((resolve, reject) => {
    const target = new URL(url);
    const req = https.request(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        path: `${target.pathname}${target.search}`,
        method,
        headers,
        family: 4,
        timeout: 20_000,
      },
      (res) => {
        const chunks = [];
        res.on("data", (chunk) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    req.on("timeout", () => {
      req.destroy(new Error(`Timed out calling ${target.hostname}`));
    });
    req.on("error", reject);
    if (body) {
      req.write(body);
    }
    req.end();
  });

const requestJsonWithRetry = async (url, options) => {
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      return await requestJson(url, options);
    } catch (error) {
      lastError = error;
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 1000));
      }
    }
  }
  throw lastError;
};

const fetchRemoteSchedule = async () => {
  const base = apiBase();
  if (!base) {
    return null;
  }

  const response = await requestJsonWithRetry(`${base}/api/automation-schedule`, {
    headers: apiHeaders(),
  });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Schedule request failed (${response.status})`);
  }

  const payload = JSON.parse(response.text);
  return payload.schedule ? normalizeSchedule(payload.schedule, { stamp: false }) : null;
};

const pickScheduleSettings = (schedule) =>
  Object.fromEntries(SCHEDULE_SETTING_KEYS.map((key) => [key, schedule?.[key] ?? null]));

/** Keep Railway's schedule on the Modal volume, and put it back after a Railway redeploy. */
const reconcileSchedule = async (remote) => {
  const backup = await readJson(SCHEDULE_BACKUP_PATH).catch(() => null);

  if (remote.updatedAt) {
    if (JSON.stringify(pickScheduleSettings(backup)) !== JSON.stringify(pickScheduleSettings(remote))) {
      await writeJson(SCHEDULE_BACKUP_PATH, remote);
    }
    return remote;
  }

  if (!backup?.updatedAt) return remote;

  const response = await requestJsonWithRetry(`${apiBase()}/api/automation-schedule`, {
    method: "POST",
    headers: apiHeaders(true),
    body: JSON.stringify(pickScheduleSettings(backup)),
  });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Could not restore the schedule on Railway (${response.status})`);
  }
  const restored = JSON.parse(response.text).schedule ?? backup;
  await writeJson(SCHEDULE_BACKUP_PATH, restored);
  log(`[Auto-Scan] Railway schedule was empty. Restored the saved copy (interval ${restored.scanInterval}).`);
  return restored;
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

  const response = await requestJsonWithRetry(`${base}/api/automation-schedule`, {
    method: "POST",
    headers: apiHeaders(true),
    body: JSON.stringify({ lastRunAt }),
  });

  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Could not store last run (${response.status})`);
  }
};

const postEmailReport = async (kind, items) => {
  const base = apiBase();
  if (!base) return null;
  const response = await requestJsonWithRetry(`${base}/api/email-report`, {
    method: "POST",
    headers: apiHeaders(true),
    body: JSON.stringify({ kind, items }),
  });
  if (response.status !== 200) return null;
  try {
    return JSON.parse(response.text);
  } catch {
    return null;
  }
};

const forwardEmailReport = async (kind, items) => {
  if (kind !== "daily" && (!Array.isArray(items) || items.length === 0)) return;
  try {
    const result = await postEmailReport(kind, items);
    if (result?.sent || result?.skipped || result?.fresh === 0) return;
  } catch (error) {
    logError(`[Email] Railway report failed: ${describeRequestError(error)}`);
  }
  if (kind === "found") await reportFound(items);
  if (kind === "published") await reportPublished(items);
  if (kind === "daily") await sendDailyReportIfDue();
};

/** Copy the website's saved MEGA session onto this volume. The password is not in that file. */
const pullMegaSession = async () => {
  const pullSecret = (process.env.MEGA_SESSION_PULL_SECRET || "").trim();
  const base = apiBase();
  if (!pullSecret || !base) return;

  const remote = await requestJsonWithRetry(`${base}/api/mega-session-export`, {
    headers: { ...apiHeaders(), "x-mega-session-pull": pullSecret },
  });
  if (remote.status === 404) return;
  if (remote.status < 200 || remote.status >= 300) {
    throw new Error(`Railway did not share the MEGA session (${remote.status})`);
  }

  const body = JSON.parse(remote.text);
  const local = await readMegaSession();
  const localAt = Date.parse(local?.savedAt || "") || 0;

  if (body?.session?.sid && body?.session?.key) {
    const remoteAt = Date.parse(body.session.savedAt || "") || 0;
    if (local && localAt > remoteAt) return;
    await writeMegaSession(body.session);
    log("[MEGA] Session copied onto Modal. The password was not included.");
    return;
  }

  const clearedAt = Date.parse(body?.clearedAt || "") || 0;
  if (clearedAt && clearedAt >= localAt) {
    await clearMegaSession();
    log("[MEGA] Saved session removed from Modal.");
  }
};

/** Refresh the saved MEGA list when due, then give Railway the same copy. */
const syncMegaManifest = async (deadlineAt) => {
  if (!isMegaRefresher()) return;

  const left = Number.isFinite(deadlineAt) ? deadlineAt - Date.now() : 4 * 60 * 1000;
  if (left < 15_000) {
    log("[MEGA] Skipped the list refresh so the run can finish.");
    return;
  }

  await pullMegaSession();
  const { refreshed, reason, manifest } = await withDeadline(
    () => refreshMegaManifest(),
    Math.min(left - 10_000, 4 * 60 * 1000),
    "MEGA refresh stopped so the run can finish",
  );
  log(
    refreshed
      ? `[MEGA] Saved list refreshed: ${manifest.items.length} files.`
      : `[MEGA] Saved list not refreshed (${reason}).`,
  );
  if (manifest.loginError) log(`[MEGA] Login paused until ${manifest.loginBlockedUntil}: ${manifest.loginError}`);

  const base = apiBase();
  if (!base || !manifest.updatedAt) return;

  const remote = await requestJsonWithRetry(`${base}/api/mega-manifest?meta=1`, { headers: apiHeaders() });
  const remoteMeta = remote.status === 200 ? JSON.parse(remote.text).meta : null;
  const remoteAt = Date.parse(remoteMeta?.updatedAt || "") || 0;
  const localAt = Date.parse(manifest.updatedAt || "") || 0;
  if (remoteAt >= localAt) return;

  const pushed = await requestJsonWithRetry(`${base}/api/mega-manifest`, {
    method: "POST",
    headers: apiHeaders(true),
    body: JSON.stringify({ manifest }),
  });
  if (pushed.status < 200 || pushed.status >= 300) {
    throw new Error(`Railway did not accept the MEGA list (${pushed.status})`);
  }
  log(`[MEGA] Railway copy updated (${manifest.items.length} files).`);
};

const main = async () => {
  const deadlineAt = Date.now() + MODAL_LIMIT_MS - EMAIL_RESERVE_MS;
  await forwardEmailReport("daily").catch((error) => logError(`[Email] ${error.message}`));
  await syncMegaManifest(deadlineAt).catch((error) => logError(`[MEGA] ${describeRequestError(error)}`));

  let schedule;
  try {
    schedule = await fetchRemoteSchedule();
  } catch (error) {
    logError(`[Auto-Scan] ${describeRequestError(error)}`);
    return;
  }

  if (!schedule) {
    const { readAutomationSchedule } = await import("./automation-schedule.js");
    schedule = await readAutomationSchedule();
  } else {
    schedule = await reconcileSchedule(schedule).catch((error) => {
      logError(`[Auto-Scan] ${describeRequestError(error)}`);
      return schedule;
    });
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

  if (!schedule.autoProcess && !schedule.autoApprove) {
    log(`[Auto-Scan] Auto-Scan and Auto-Process are off. Interval is ${minutes} min, nothing scanned.`);
    return;
  }
  const publish = schedule.autoApprove;

  const previousScanAt = await readLastScanAt();
  const lastRunMs = latestTimestamp(schedule.lastRunAt, previousScanAt);
  const runNow = process.env.HILAL_RUN_NOW === "1";
  const hours = RUN_HOURS_BY_INTERVAL[schedule.scanInterval].map((hour) => `${hour}:00`).join(" and ");
  if (runNow) {
    log(`[Auto-Scan] Run requested by hand. The ${hours} schedule is ignored this once; the timer is left as it was.`);
  } else if (!isModalRunDue(schedule, Date.now(), lastRunMs)) {
    log(`[Auto-Scan] Not due. The dashboard runs at ${hours} SAST.`);
    return;
  }

  const locked = await acquireLock();
  if (!locked) {
    log("[Auto-Scan] Another run is still in progress. Skipping.");
    return;
  }

  try {
    log(
      publish
        ? `[Auto-Scan] Scheduled run (${hours} SAST). Starting publish cycle.`
        : `[Auto-Scan] Scheduled run (${hours} SAST). Auto-Process is off, so this scans and mails only.`,
    );
    const cycle = await runAutoScanCycle({ forceEnabled: true, reportEmail: false, publish, deadlineAt });
    await forwardEmailReport("found", cycle?.found);
    await forwardEmailReport("published", cycle?.published);
    if (runNow) {
      const state = await readJson(STATE_PATH);
      await writeJson(STATE_PATH, { ...state, lastScanAt: previousScanAt });
    } else {
      await rememberLastRun(new Date().toISOString());
    }
  } finally {
    await releaseLock();
  }
};

main()
  .catch((error) => {
    logError(`[Auto-Scan] ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => {
    // A MEGA connection can stay open after the mail is sent. Leave anyway,
    // or Modal still kills the run at 10 minutes and the email looks lost.
    setTimeout(() => process.exit(process.exitCode || 0), 250);
  });
