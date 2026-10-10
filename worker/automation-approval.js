/**
 * Schedule changes from the dashboard wait for approval by email. The site
 * login is a browser-only date code, so the change itself is only applied
 * through the link sent to the report recipients.
 */
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import fs from "node:fs/promises";
import { readJson, resolveFromRoot, writeJson } from "./captivate/shared.js";
import {
  RUN_HOURS_BY_INTERVAL,
  normalizeSchedule,
  readAutomationSchedule,
  writeAutomationSchedule,
} from "./automation-schedule.js";
import { maskedRecipients, sendNoticeEmail } from "./email-report.js";

export const PENDING_PATH = resolveFromRoot("data", "automation-pending.json");
export const APPROVAL_TTL_MS = 30 * 60 * 1000;
const REQUEST_GAP_MS = 60 * 1000;

export class ApprovalError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

const hashToken = (token) => createHash("sha256").update(String(token || "")).digest("hex");

const sameHash = (left, right) => {
  const a = Buffer.from(String(left), "hex");
  const b = Buffer.from(String(right), "hex");
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
};

/** The person-editable part of a schedule. Auto-Process cannot publish without Auto-Scan. */
export const cleanChange = (input = {}) => {
  const { scanInterval, autoProcess, autoApprove } = normalizeSchedule(input, { stamp: false });
  return { scanInterval, autoProcess: autoProcess || autoApprove, autoApprove, paused: false };
};

export const describeRunTimes = (scanInterval) => {
  const hours = RUN_HOURS_BY_INTERVAL[scanInterval];
  if (!hours) return "Off";
  return hours.length > 1 ? "Twice a day (11:00 and 23:00)" : "Once a day (23:00)";
};

export const describeChange = (settings) => [
  ["Modal runs", describeRunTimes(settings.scanInterval)],
  ["Auto-Scan", settings.autoProcess ? "On" : "Off"],
  ["Auto-Process", settings.autoApprove ? "On" : "Off"],
];

const sameSettings = (left, right) =>
  ["scanInterval", "autoProcess", "autoApprove", "paused"].every((key) => left[key] === right[key]);

export const readPendingChange = async (now = Date.now()) => {
  const pending = await readJson(PENDING_PATH).catch(() => null);
  if (!pending?.tokenHash || Date.parse(pending.expiresAt || "") <= now) return null;
  return pending;
};

/** What the dashboard may see: never the token hash. */
export const publicPendingChange = (pending) =>
  pending
    ? { change: pending.change, requestedAt: pending.requestedAt, expiresAt: pending.expiresAt, sentTo: maskedRecipients() }
    : null;

const escapeHtml = (value) =>
  String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const comparisonRows = (current, change) =>
  describeChange(change)
    .map(([label, next], index) => {
      const before = describeChange(current)[index][1];
      const changed = before !== next;
      return `<tr><td style="padding:6px 12px 6px 0;color:#5C6B7A;">${label}</td>
        <td style="padding:6px 12px;color:#8A97A6;">${escapeHtml(before)}</td>
        <td style="padding:6px 0;font-weight:${changed ? 700 : 400};color:${changed ? "#15803D" : "#1A2744"};">${escapeHtml(next)}</td></tr>`;
    })
    .join("");

/** Save the request and email the approve link. Returns the public pending change. */
export const requestScheduleChange = async ({ input, approveBaseUrl, now = Date.now(), send = sendNoticeEmail }) => {
  const current = await readAutomationSchedule();
  const change = cleanChange(input);
  if (sameSettings(current, change)) throw new ApprovalError("That is already the schedule. Nothing to approve.");

  const existing = await readPendingChange(now);
  if (existing && now - Date.parse(existing.requestedAt) < REQUEST_GAP_MS) {
    throw new ApprovalError("An approval email was sent less than a minute ago. Check your inbox.", 429);
  }

  const token = randomBytes(24).toString("base64url");
  const pending = {
    change,
    tokenHash: hashToken(token),
    requestedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + APPROVAL_TTL_MS).toISOString(),
  };
  await writeJson(PENDING_PATH, pending);

  const link = `${approveBaseUrl}/api/automation-schedule/confirm?token=${token}`;
  const rows = comparisonRows(current, change);
  try {
    await send({
      subject: "Hilal · Approve automation schedule change",
      html: `<div style="font-family:Arial,sans-serif;color:#1A2744;max-width:560px;">
        <h2 style="margin:0 0 8px;">Approve a schedule change?</h2>
        <p style="color:#5C6B7A;">Someone asked the Hilal dashboard to change when the Modal worker scans and publishes.</p>
        <table style="border-collapse:collapse;font-size:14px;margin:12px 0;">
          <tr><td></td><td style="padding:0 12px;font-size:11px;color:#8A97A6;">NOW</td><td style="font-size:11px;color:#8A97A6;">REQUESTED</td></tr>
          ${rows}
        </table>
        <p><a href="${link}" style="display:inline-block;background:#15803D;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Review and approve</a></p>
        <p style="font-size:12px;color:#8A97A6;">The link works for 30 minutes and only once. If you did not ask for this, ignore this email and nothing changes.</p>
      </div>`,
      text: [
        "Approve a Hilal automation schedule change?",
        ...describeChange(change).map(([label, value]) => `${label}: ${value}`),
        `Review and approve (30 minutes, once): ${link}`,
        "If you did not ask for this, ignore this email and nothing changes.",
      ].join("\n"),
    });
  } catch (error) {
    await fs.rm(PENDING_PATH, { force: true });
    throw error;
  }

  return publicPendingChange(pending);
};

/** The pending change this token approves, or null. Does not use the token up. */
export const pendingForToken = async (token, now = Date.now()) => {
  const pending = await readPendingChange(now);
  return pending && sameHash(pending.tokenHash, hashToken(token)) ? pending : null;
};

/** Apply the change once. Returns { schedule, current } or null when the link is not valid. */
export const approveScheduleChange = async (token, now = Date.now()) => {
  const pending = await pendingForToken(token, now);
  if (!pending) return null;
  await fs.rm(PENDING_PATH, { force: true });
  const current = await readAutomationSchedule();
  const schedule = await writeAutomationSchedule({ ...current, ...pending.change });
  return { schedule, current };
};

export const cancelScheduleChange = async () => {
  await fs.rm(PENDING_PATH, { force: true });
};
