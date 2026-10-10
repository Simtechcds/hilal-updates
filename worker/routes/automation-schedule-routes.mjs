import { readRequestBody, readRequestText, sendError, sendJson, getRequestUrl } from "../api-utils.mjs";
import { verifyApiAuth } from "../api-auth.mjs";
import {
  RUN_HOURS_BY_INTERVAL,
  nextModalRunAt,
  readAutomationSchedule,
  writeAutomationSchedule,
} from "../automation-schedule.js";
import {
  ApprovalError,
  approveScheduleChange,
  cancelScheduleChange,
  describeChange,
  pendingForToken,
  publicPendingChange,
  readPendingChange,
  requestScheduleChange,
} from "../automation-approval.js";

const sastLabel = (ms) =>
  new Date(ms).toLocaleString("en-ZA", {
    timeZone: "Africa/Johannesburg",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const describeSchedule = (schedule) => {
  const hours = RUN_HOURS_BY_INTERVAL[schedule.scanInterval];
  if (!hours) return "Modal does not run. Choose a schedule in the dashboard.";
  if (schedule.paused) return "Modal is paused.";
  if (!schedule.autoProcess && !schedule.autoApprove) return "Auto-Scan and Auto-Process are off, so Modal does nothing.";
  const nextAt = nextModalRunAt(schedule);
  const action = schedule.autoApprove ? "scans and publishes" : "scans and emails new audio";
  return `Modal ${action} at ${hours.map((hour) => `${hour}:00`).join(" and ")} SAST.${nextAt ? ` Next run ${sastLabel(nextAt)}.` : ""}`;
};

const scheduleResponse = async (schedule) => {
  const nextAt = nextModalRunAt(schedule);
  return {
    ok: true,
    schedule,
    nextRunAt: nextAt ? new Date(nextAt).toISOString() : null,
    runHours: RUN_HOURS_BY_INTERVAL[schedule.scanInterval] ?? [],
    pending: publicPendingChange(await readPendingChange()),
    message: describeSchedule(schedule),
  };
};

/** GET is public. POST writes directly and is for the Modal worker only (API secret). */
export const handleAutomationSchedule = async (req, res) => {
  if (req.method === "GET") {
    try {
      sendJson(res, 200, await scheduleResponse(await readAutomationSchedule()));
    } catch (error) {
      sendError(res, error, 500, "automation schedule read failed");
    }
    return true;
  }

  if (req.method !== "POST") {
    return false;
  }
  if (!verifyApiAuth(req, res)) return true;

  try {
    const body = await readRequestBody(req);
    const current = await readAutomationSchedule();
    const patch = {};

    if (body.scanInterval !== undefined) patch.scanInterval = body.scanInterval;
    if (body.autoProcess !== undefined) patch.autoProcess = body.autoProcess;
    if (body.autoApprove !== undefined) patch.autoApprove = body.autoApprove;
    if (body.paused !== undefined) patch.paused = body.paused;
    if (body.lastRunAt !== undefined) patch.lastRunAt = body.lastRunAt;

    sendJson(res, 200, await scheduleResponse(await writeAutomationSchedule({ ...current, ...patch })));
  } catch (error) {
    sendError(res, error, 500, "automation schedule save failed");
  }

  return true;
};

const publicBaseUrl = (req) => {
  const proto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim() || "http";
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  return `${proto}://${host}`;
};

/** POST asks for a change and emails the approve link. { cancel: true } withdraws it. */
export const handleAutomationScheduleRequest = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    const body = await readRequestBody(req);
    if (body.cancel === true) {
      await cancelScheduleChange();
    } else {
      await requestScheduleChange({ input: body, approveBaseUrl: publicBaseUrl(req) });
    }
    sendJson(res, 200, await scheduleResponse(await readAutomationSchedule()));
  } catch (error) {
    if (error instanceof ApprovalError) {
      sendJson(res, error.status, { ok: false, error: error.message });
    } else {
      sendError(res, error, 500, "automation schedule request failed");
    }
  }
  return true;
};

const escapeHtml = (value) =>
  String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const sendPage = (res, status, title, body) => {
  res.statusCode = status;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.end(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title></head>
<body style="font-family:Arial,sans-serif;background:#F4F7FA;color:#1A2744;margin:0;padding:32px 16px;">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:24px;box-shadow:0 2px 12px rgba(0,0,0,.06);">
<h2 style="margin-top:0;">${escapeHtml(title)}</h2>${body}</div></body></html>`);
};

const settingsList = (settings) =>
  `<table style="border-collapse:collapse;font-size:15px;margin:12px 0;">${describeChange(settings)
    .map(([label, value]) => `<tr><td style="padding:6px 16px 6px 0;color:#5C6B7A;">${label}</td><td style="font-weight:600;">${escapeHtml(value)}</td></tr>`)
    .join("")}</table>`;

const EXPIRED = "This link has expired or was already used. Ask for the change again on the dashboard.";

/**
 * GET shows the change with an Approve button, so a mail scanner opening the
 * link changes nothing. POST (the button) applies it.
 */
export const handleAutomationScheduleConfirm = async (req, res) => {
  try {
    if (req.method === "GET") {
      const token = getRequestUrl(req).searchParams.get("token") || "";
      const pending = await pendingForToken(token);
      if (!pending) {
        sendPage(res, 410, "Link no longer valid", `<p>${EXPIRED}</p>`);
        return true;
      }
      sendPage(
        res,
        200,
        "Approve schedule change",
        `<p style="color:#5C6B7A;">The Modal worker will follow this from its next wake:</p>${settingsList(pending.change)}
<form method="post"><input type="hidden" name="token" value="${escapeHtml(token)}">
<button type="submit" style="background:#15803D;color:#fff;border:0;border-radius:8px;padding:12px 20px;font-size:15px;font-weight:600;cursor:pointer;">Approve change</button></form>
<p style="font-size:12px;color:#8A97A6;">Not you? Close this page. Nothing changes.</p>`,
      );
      return true;
    }

    if (req.method !== "POST") return false;
    const token = new URLSearchParams(await readRequestText(req)).get("token") || "";
    const result = await approveScheduleChange(token);
    if (!result) {
      sendPage(res, 410, "Link no longer valid", `<p>${EXPIRED}</p>`);
      return true;
    }
    const nextAt = nextModalRunAt(result.schedule);
    sendPage(
      res,
      200,
      "Schedule updated",
      `${settingsList(result.schedule)}<p>${escapeHtml(describeSchedule(result.schedule))}</p>
<p style="font-size:12px;color:#8A97A6;">${nextAt ? "" : "Modal stays idle until the schedule is turned on again. "}You can close this page.</p>`,
    );
  } catch (error) {
    sendError(res, error, 500, "automation schedule approval failed");
  }
  return true;
};
