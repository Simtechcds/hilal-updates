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
import { publishReportFields } from "./auto-publish-review.js";
import { confirmPlanGroups } from "./publish-confirm.js";
import {
  allPlanContainersDone,
  nightPublishedFromReviews,
  shouldSendNightPublished,
} from "./publish-night-email.js";
import { isModalRunDue, normalizeSchedule, parseIntervalMinutes, RUN_HOURS_BY_INTERVAL } from "./automation-schedule.js";
import { runAutoScanCycle } from "./server-cron.js";
import { reportFound, reportPublished, sendDailyReportIfDue } from "./email-report.js";
import { isMegaRefresher, refreshMegaManifest } from "./mega-manifest.js";
import { clearMegaSession, readMegaSession, writeMegaSession } from "./mega-session.js";
import { log, logError } from "./worker-logger.js";
import { withDeadline } from "./run-deadline.js";

/** Modal kills the container at 20 minutes. Leave time to send the email first. */
const EMAIL_RESERVE_MS = 2 * 60 * 1000;
const MODAL_LIMIT_MS = 20 * 60 * 1000;

const LOCK_PATH = resolveFromRoot("data", "auto-scan.lock");
const STATE_PATH = resolveFromRoot("data", "auto-scan-state.json");
const PLAN_PATH = resolveFromRoot("data", "publish-plan.json");
const CONFIRM_PATH = resolveFromRoot("data", "publish-confirm.json");
const NIGHT_EMAIL_PATH = resolveFromRoot("data", "publish-night-email.json");
const GROUP_NAMES = ["all", "main", "morning", "shubguzari", "jumuah"];
const groupStatePath = (group) => resolveFromRoot("data", `auto-scan-state-${group}.json`);
const groupReviewPath = (group) => resolveFromRoot("data", `auto-publish-review-${group}.json`);
const containerStatusPath = (group) => resolveFromRoot("data", `publish-container-${group}.json`);
const SCHEDULE_BACKUP_PATH = resolveFromRoot("data", "automation-schedule-backup.json");
const LOCK_STALE_MS = 19 * 60 * 1000;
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

const postEmailReport = async (kind, items, { fullList = false } = {}) => {
  const base = apiBase();
  if (!base) return null;
  const response = await requestJsonWithRetry(`${base}/api/email-report`, {
    method: "POST",
    headers: apiHeaders(true),
    body: JSON.stringify({ kind, items, fullList: Boolean(fullList) }),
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

const mergeGroupProgress = async () => {
  let main = { processedTitles: [], processedUrls: [], lastScanAt: null };
  try {
    main = await readJson(STATE_PATH);
  } catch {
    // The first night has no saved progress.
  }
  const titles = new Set(main.processedTitles || []);
  const urls = new Set(main.processedUrls || []);
  for (const name of GROUP_NAMES) {
    try {
      const extra = await readJson(groupStatePath(name));
      for (const title of extra.processedTitles || []) titles.add(title);
      for (const url of extra.processedUrls || []) urls.add(url);
    } catch {
      // That container has not published yet.
    }
  }
  await writeJson(STATE_PATH, {
    ...main,
    processedTitles: [...titles].slice(-5000),
    processedUrls: [...urls].slice(-5000),
  });
};

const postPublishReport = async (body) => {
  const base = apiBase();
  if (!base) return;
  const response = await requestJsonWithRetry(`${base}/api/auto-publish-review`, {
    method: "POST",
    headers: apiHeaders(true),
    body: JSON.stringify(body),
  });
  if (response.status < 200 || response.status >= 300) {
    throw new Error(`Railway did not store the publish report (${response.status})`);
  }
  let result = {};
  try {
    result = JSON.parse(response.text || "{}");
  } catch {
    result = {};
  }
  const mailed = result.mailed === true;
  let sent = result.sent === true;
  const published = Array.isArray(result.published)
    ? result.published
    : (Array.isArray(body.updated) ? body.updated : []).map((row) => ({
        title: row.title,
        key: row.title || row.key,
        source: row.source || "",
      }));
  // Same as the scan mail: if the site could not send, this container sends.
  if (mailed && !sent && published.length) {
    try {
      const remote = await postEmailReport("published", published, { fullList: true });
      if (remote?.sent || remote?.fresh === 0) sent = true;
    } catch (error) {
      logError(`[Email] Railway report failed: ${describeRequestError(error)}`);
    }
    if (!sent) {
      const local = await reportPublished(published, { fullList: true }).catch((error) => {
        logError(`[Email] ${error.message}`);
        return { sent: false };
      });
      sent = local?.sent === true || local?.fresh === 0;
    }
    if (sent) {
      await requestJsonWithRetry(`${base}/api/auto-publish-review`, {
        method: "POST",
        headers: apiHeaders(true),
        body: JSON.stringify({ planId: body.planId, groups: body.groups, emailSent: true }),
      }).catch((error) => logError(`[Auto-Scan] ${describeRequestError(error)}`));
    }
  }
  log(
    `[Auto-Scan] Publish report stored${
      mailed && sent ? ". Published email sent." : mailed ? ". Published email still needed." : "."
    }`,
  );
};

const writeContainerStatus = async (group, patch) => {
  const file = containerStatusPath(group);
  let current = {};
  try {
    current = await readJson(file);
  } catch {
    current = {};
  }
  await writeJson(file, { ...current, ...patch, group });
};

const readPlanContainers = async (plan) => {
  const statuses = {};
  const reviews = {};
  for (const group of Array.isArray(plan?.containers) ? plan.containers : []) {
    try {
      statuses[group] = await readJson(containerStatusPath(group));
    } catch {
      statuses[group] = null;
    }
    try {
      reviews[group] = await readJson(groupReviewPath(group));
    } catch {
      reviews[group] = null;
    }
  }
  return { statuses, reviews };
};

/**
 * Send one email with every lecture published tonight.
 * Runs on Modal from the volume files so a site lag cannot drop follow-up uploads.
 */
const sendFullNightPublishedEmail = async (plan) => {
  const planId = String(plan?.planId || "").trim();
  if (!planId) return { sent: false, count: 0 };
  const { statuses, reviews } = await readPlanContainers(plan);
  if (!allPlanContainersDone({ plan, statuses })) return { sent: false, count: 0 };

  const published = nightPublishedFromReviews(reviews);
  let prior = {};
  try {
    prior = await readJson(NIGHT_EMAIL_PATH);
  } catch {
    prior = {};
  }
  const mailedCount = prior.planId === planId ? Number(prior.count) || 0 : 0;
  if (!shouldSendNightPublished({ published, mailedCount })) {
    return { sent: false, count: published.length };
  }

  let sent = false;
  try {
    const remote = await postEmailReport("published", published, { fullList: true });
    sent = remote?.sent === true || remote?.fresh === published.length;
  } catch (error) {
    logError(`[Email] Railway night summary failed: ${describeRequestError(error)}`);
  }
  if (!sent) {
    const local = await reportPublished(published, { fullList: true }).catch((error) => {
      logError(`[Email] ${error.message}`);
      return { sent: false };
    });
    sent = local?.sent === true;
  }
  if (sent) {
    await writeJson(NIGHT_EMAIL_PATH, {
      planId,
      count: published.length,
      at: new Date().toISOString(),
      titles: published.map((row) => row.title),
    });
    const base = apiBase();
    if (base) {
      await requestJsonWithRetry(`${base}/api/auto-publish-review`, {
        method: "POST",
        headers: apiHeaders(true),
        body: JSON.stringify({ planId, groups: plan.containers, emailSent: true }),
      }).catch((error) => logError(`[Auto-Scan] ${describeRequestError(error)}`));
    }
    log(`[Auto-Scan] Published email sent with ${published.length} lecture${published.length === 1 ? "" : "s"}.`);
  }
  return { sent, count: published.length };
};

/** 23:30 SAST. Send the published email if it is missing, and name containers that must start again. */
const runPublishConfirm = async () => {
  const confirmId = String(process.env.HILAL_CONFIRM_ID || "").trim();
  let plan = {};
  try {
    plan = await readJson(PLAN_PATH);
  } catch {
    plan = {};
  }
  const { statuses, reviews } = await readPlanContainers(plan);
  const decision = confirmPlanGroups({ plan, now: Date.now(), statuses, reviews });
  await writeJson(CONFIRM_PATH, { confirmId, ...decision, at: new Date().toISOString() });

  for (const group of decision.resend) {
    const saved = reviews[group] || {};
    await postPublishReport({
      planId: plan.planId,
      groups: plan.containers,
      group,
      done: true,
      pass: Number(statuses[group]?.pass) || 1,
      ...publishReportFields(saved),
    }).catch((error) => logError(`[Auto-Scan] ${error.message}`));
  }

  const nightMail = await sendFullNightPublishedEmail(plan).catch((error) => {
    logError(`[Auto-Scan] ${error.message}`);
    return { sent: false, count: 0 };
  });

  if (decision.running.length) {
    log(`[Auto-Scan] 23:30 check. Still publishing: ${decision.running.join(", ")}.`);
  }
  if (decision.retry.length) {
    log(`[Auto-Scan] 23:30 check. Starting ${decision.retry.map((item) => item.group).join(", ")} again.`);
  } else if (nightMail.sent) {
    log(`[Auto-Scan] 23:30 check. Published email sent with ${nightMail.count} lecture${nightMail.count === 1 ? "" : "s"}.`);
  } else if (decision.resend.length && decision.running.length === 0) {
    log("[Auto-Scan] 23:30 check. Every container finished. The published email is confirmed.");
  } else if (decision.running.length === 0) {
    log("[Auto-Scan] 23:30 check. Nothing to publish again.");
  }
};

const main = async () => {
  const confirmMode = process.env.HILAL_MODE === "confirm";
  const deadlineAt = Date.now() + MODAL_LIMIT_MS - EMAIL_RESERVE_MS;
  if (!confirmMode) {
    await forwardEmailReport("daily").catch((error) => logError(`[Email] ${error.message}`));
    await syncMegaManifest(deadlineAt).catch((error) => logError(`[MEGA] ${describeRequestError(error)}`));
  }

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

  if (confirmMode) {
    if (!publish) {
      log("[Auto-Scan] 23:30 check skipped. Auto publish is off.");
      await writeJson(CONFIRM_PATH, { confirmId: String(process.env.HILAL_CONFIRM_ID || "").trim(), retry: [], resend: [] });
      return;
    }
    await runPublishConfirm();
    return;
  }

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

  const assess = process.env.HILAL_MODE === "assess";
  const publishGroup = String(process.env.HILAL_PUBLISH_GROUP || "").trim();
  const pass = Number(process.env.HILAL_PASS) || 1;
  const grouped = Boolean(publishGroup);

  if (!grouped) {
    const locked = await acquireLock();
    if (!locked) {
      log("[Auto-Scan] Another run is still in progress. Skipping.");
      return;
    }
  }

  try {
    if (assess) {
      await mergeGroupProgress();
      log(
        publish
          ? `[Auto-Scan] Scheduled run (${hours} SAST). Counting what still needs publishing.`
          : `[Auto-Scan] Scheduled run (${hours} SAST). Auto-Process is off, so this scans and mails only.`,
      );
      const cycle = publish
        ? await runAutoScanCycle({
            forceEnabled: true,
            reportEmail: false,
            publish: true,
            assessOnly: true,
            deadlineAt,
          })
        : await runAutoScanCycle({
            forceEnabled: true,
            reportEmail: false,
            publish: false,
            deadlineAt,
          });
      if (publish) {
        const containers = cycle?.containers || [];
        await writeJson(PLAN_PATH, {
          planId: String(process.env.HILAL_PLAN_ID || "").trim(),
          containers,
          counts: cycle?.counts || {},
          at: new Date().toISOString(),
        });
        if (process.env.HILAL_PLAN_ID) {
          await postPublishReport({
            planId: String(process.env.HILAL_PLAN_ID).trim(),
            groups: containers,
          }).catch((error) => logError(`[Auto-Scan] ${error.message}`));
        }
        log(
          `[Auto-Scan] ${containers.length} upload container${containers.length === 1 ? "" : "s"} needed${
            containers.length ? `: ${containers.join(", ")}` : ""
          }.`,
        );
      }
      await forwardEmailReport("found", cycle?.found);
      if (!runNow) await rememberLastRun(new Date().toISOString());
      return;
    }

    log(
      publish
        ? `[Auto-Scan] Upload container${publishGroup ? ` (${publishGroup})` : ""} pass ${pass}.`
        : `[Auto-Scan] Scheduled run (${hours} SAST). Auto-Process is off, so this scans and mails only.`,
    );
    let planForStatus = {};
    if (grouped) {
      try {
        planForStatus = await readJson(PLAN_PATH);
      } catch {
        planForStatus = {};
      }
      await writeContainerStatus(publishGroup, {
        planId: planForStatus.planId || "",
        pass,
        startedAt: new Date().toISOString(),
        finishedAt: null,
        done: false,
        waiting: null,
      });
    }
    const cycle = await runAutoScanCycle({
      forceEnabled: true,
      reportEmail: false,
      publish,
      deadlineAt,
      publishContainer: publishGroup || "all",
      reviewPath: grouped ? groupReviewPath(publishGroup) : undefined,
      statePath: grouped ? groupStatePath(publishGroup) : undefined,
      appendRun: pass > 1,
    });
    if (grouped) {
      const plan = planForStatus;
      const waiting = Number(cycle?.waiting) || 0;
      // One container only: mark done, mail what published, then shut down.
      await writeContainerStatus(publishGroup, {
        planId: plan.planId || "",
        pass,
        finishedAt: new Date().toISOString(),
        done: true,
        waiting,
      });
      const reviewFile = groupReviewPath(publishGroup);
      let savedReview = {};
      try {
        savedReview = await readJson(reviewFile);
      } catch {
        savedReview = {};
      }
      await postPublishReport({
        planId: plan.planId,
        groups: plan.containers,
        group: publishGroup,
        done: true,
        pass,
        ...publishReportFields(savedReview),
      }).catch((error) => logError(`[Auto-Scan] ${error.message}`));
      await sendFullNightPublishedEmail(plan).catch((error) => logError(`[Auto-Scan] ${error.message}`));
      if (waiting > 0) {
        log(
          `[Auto-Scan] ${waiting} file${waiting === 1 ? "" : "s"} still waiting. Container stops after the email; 23:30 can finish the rest.`,
        );
      }
      log("[Auto-Scan] Published email sent (or confirmed). Shutting this container down.");
    } else {
      await forwardEmailReport("found", cycle?.found);
      await forwardEmailReport("published", cycle?.published);
    }
    if (runNow && !grouped) {
      const state = await readJson(STATE_PATH);
      await writeJson(STATE_PATH, { ...state, lastScanAt: previousScanAt });
    } else if (!runNow) {
      await rememberLastRun(new Date().toISOString());
    }
  } finally {
    if (!grouped) await releaseLock();
  }
};

main()
  .catch((error) => {
    logError(`[Auto-Scan] ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => {
    // A MEGA connection can stay open after the mail is sent. Leave anyway,
    // or Modal still kills the run at 20 minutes and the email looks lost.
    setTimeout(() => process.exit(process.exitCode || 0), 250);
  });
