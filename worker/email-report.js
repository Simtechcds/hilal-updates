/**
 * Brief Hilal mail.
 * One rollup at 08:30 SAST. A short note when a scan finds new audio.
 * A short note when a manual or automatic publish succeeds.
 */
import fs from "node:fs/promises";
import { readJson, resolveFromRoot, writeJson } from "./captivate/shared.js";
import { readRequestBody, sendError, sendJson } from "./api-utils.mjs";
import { log, logError } from "./worker-logger.js";

const STATE_PATH = resolveFromRoot("data", "email-report-state.json");
const LOGO_PATH = resolveFromRoot("src", "assets", "hilal_app_logo_lg.webp");
const SCAN_IMAGE_PATH = resolveFromRoot("src", "assets", "nu", "03_nuHilal.webp");
const PUBLISH_IMAGE_PATH = resolveFromRoot("src", "assets", "nu", "02_nuHilal.webp");
const LOGO_CID = "hilal-logo";
const SCAN_CID = "hilal-scan";
const PUBLISH_CID = "hilal-publish";
const MAX_LINES = 40;
const MAX_SEEN = 800;
const REVIEW_LINK_LABEL = "Confirm publish";

const reviewPublishedUrl = () => {
  const origin = String(process.env.HILAL_SITE_URL || "https://updates.ihilal.durban")
    .trim()
    .replace(/\/$/, "");
  return `${origin}/?tab=auto-review`;
};

const reviewLinkHtml = () => `
  <div style="margin-top:16px;font-size:13px;line-height:1.45;color:#5C6B7A;">
    Already published. This only confirms it was correct.
    <div style="margin-top:8px;">
      <a href="${escapeHtml(reviewPublishedUrl())}" style="color:#146C36;font-size:14px;font-weight:700;text-decoration:underline;">${REVIEW_LINK_LABEL}</a>
    </div>
  </div>`;

const emptyState = () => ({
  lastDailyOn: null,
  seenFound: [],
  seenPublished: [],
  pendingFound: [],
  pendingPublished: [],
});

let chain = Promise.resolve();

const withState = (work) => {
  const run = chain.then(work, work);
  chain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
};

const readState = async () => {
  try {
    return { ...emptyState(), ...(await readJson(STATE_PATH)) };
  } catch {
    return emptyState();
  }
};

const sastParts = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Johannesburg",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const pick = (type) => parts.find((part) => part.type === type)?.value ?? "";
  return {
    dayKey: `${pick("year")}-${pick("month")}-${pick("day")}`,
    hour: Number(pick("hour")),
    minute: Number(pick("minute")),
    label: `${pick("hour")}:${pick("minute")} SAST`,
  };
};

const recipients = () =>
  [...new Set([process.env.RESEND_TO_EMAIL1, process.env.RESEND_TO_EMAIL2]
    .flatMap((value) => String(value || "").split(/[,;]+/))
    .map((value) => value.trim())
    .filter((value) => value.includes("@")))];

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const cleanPubs = (pubs) =>
  (Array.isArray(pubs) ? pubs : [])
    .map((pub) => ({
      brand: String(pub?.brand || "").trim().slice(0, 40),
      thumb: String(pub?.thumb || pub?.thumbPath || "").trim().slice(0, 240),
    }))
    .filter((pub) => pub.brand);

const cleanItem = (item) => {
  const title = String(item?.title || "").trim().slice(0, 180);
  const source = String(item?.source || "").trim().slice(0, 80);
  const key = String(item?.key || item?.audioUrl || title).trim().toLowerCase().slice(0, 300);
  if (!title || !key) return null;
  const pubs = cleanPubs(item?.pubs);
  return { title, source, key, ...(pubs.length ? { pubs } : {}) };
};

const uniqueItems = (items) => {
  const seen = new Set();
  const cleaned = [];
  for (const item of items || []) {
    const next = cleanItem(item);
    if (!next || seen.has(next.key)) continue;
    seen.add(next.key);
    cleaned.push(next);
  }
  return cleaned;
};

const thumbCidFor = (thumbPath) => {
  const base = String(thumbPath || "")
    .replace(/\\/g, "/")
    .split("/")
    .pop()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .toLowerCase();
  return `pub-thumb-${base || "x"}`;
};

const pubsHtml = (pubs) => {
  if (!Array.isArray(pubs) || !pubs.length) return "";
  const chips = pubs
    .map((pub) => {
      const cid = thumbCidFor(pub.thumb);
      const img = pub.thumb
        ? `<img src="cid:${cid}" alt="" width="36" height="36" style="display:block;width:36px;height:36px;border-radius:8px;border:0;object-fit:cover;">`
        : "";
      return `<td style="padding:0 10px 0 0;vertical-align:middle;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          ${img ? `<td style="padding-right:6px;">${img}</td>` : ""}
          <td style="font-size:12px;font-weight:700;color:#146C36;white-space:nowrap;">${escapeHtml(pub.brand)} ✓</td>
        </tr></table>
      </td>`;
    })
    .join("");
  return `<div style="margin-top:8px;"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${chips}</tr></table></div>`;
};

const linesHtml = (items) => {
  const shown = items.slice(0, MAX_LINES);
  const rows = shown
    .map(
      (item) => `<tr><td style="padding:10px 0;border-bottom:1px solid #D5DEE8;">
        <div style="font-size:15px;font-weight:600;color:#1A2744;">${escapeHtml(item.title)}</div>
        ${item.source ? `<div style="margin-top:2px;font-size:12px;color:#5C6B7A;">${escapeHtml(item.source)}</div>` : ""}
        ${pubsHtml(item.pubs)}
      </td></tr>`,
    )
    .join("");
  const extra =
    items.length > shown.length
      ? `<tr><td style="padding:8px 0;font-size:12px;color:#8A97A6;">And ${items.length - shown.length} more.</td></tr>`
      : "";
  return rows + extra;
};

const sectionHtml = (label, items, emptyText) => `
  <div style="margin-top:16px;font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#E0A21A;">${label}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${items.length ? linesHtml(items) : `<tr><td style="padding:10px 0;font-size:14px;color:#5C6B7A;">${emptyText}</td></tr>`}
  </table>`;

const fromNameFor = (kind) => {
  const names = {
    updates: process.env.RESEND_FROM_NAME_UPDATES || "HILAL UPDATES",
    scan: process.env.RESEND_FROM_NAME_SCAN || "HILAL AUTO_SCAN",
    publish: process.env.RESEND_FROM_NAME_PUBLISH || "HILAL PUBLISH",
  };
  return String(names[kind] || names.updates).trim();
};

const imageFor = (kind) => {
  if (kind === "scan") {
    return { path: SCAN_IMAGE_PATH, cid: SCAN_CID, name: "03_nuHilal.webp", banner: true };
  }
  if (kind === "publish") {
    return { path: PUBLISH_IMAGE_PATH, cid: PUBLISH_CID, name: "02_nuHilal.webp", banner: true };
  }
  return { path: LOGO_PATH, cid: LOGO_CID, name: "hilal-logo.webp", banner: false };
};

const collectThumbAttachments = async (publishedItems) => {
  const byCid = new Map();
  for (const item of publishedItems || []) {
    for (const pub of item.pubs || []) {
      const thumb = String(pub.thumb || "").trim();
      if (!thumb) continue;
      const cid = thumbCidFor(thumb);
      if (byCid.has(cid)) continue;
      try {
        const content = await fs.readFile(thumb);
        byCid.set(cid, {
          filename: thumb.split(/[/\\]/).pop() || `${cid}.webp`,
          content: content.toString("base64"),
          content_id: cid,
          contentId: cid,
          content_type: "image/webp",
        });
      } catch {
        // Missing thumb file — brand label still shows without the image.
      }
    }
  }
  return [...byCid.values()];
};

const buildHtml = async ({ kind, found, published, showEmpty }) => {
  const heading = fromNameFor(kind);
  const artwork = imageFor(kind);
  let image = null;
  try {
    image = await fs.readFile(artwork.path);
  } catch {
    image = null;
  }

  const foundItems = found || [];
  const publishedItems = published || [];
  const blocks = [
    foundItems.length || showEmpty ? sectionHtml("New", foundItems, "Nothing new.") : "",
    publishedItems.length || showEmpty ? sectionHtml("Published", publishedItems, "Nothing published.") : "",
    publishedItems.length ? reviewLinkHtml() : "",
  ].join("");

  const header = artwork.banner
    ? `${image ? `<tr><td style="padding:0;"><img src="cid:${artwork.cid}" alt="" width="520" style="display:block;width:100%;max-width:520px;height:auto;border-radius:18px 18px 0 0;border:0;"></td></tr>` : ""}
       <tr><td style="padding:14px 18px 0;font-size:13px;font-weight:800;letter-spacing:0.08em;color:#1A2744;">${escapeHtml(heading)}</td></tr>`
    : `<tr><td style="padding:16px 18px 8px;">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            ${image ? `<td style="padding-right:10px;"><img src="cid:${artwork.cid}" alt="" width="48" style="display:block;width:48px;height:auto;border:0;"></td>` : ""}
            <td style="font-size:13px;font-weight:800;letter-spacing:0.08em;color:#1A2744;">${escapeHtml(heading)}</td>
          </tr></table>
        </td></tr>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<body style="margin:0;padding:0;background:#D7E4EF;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#D7E4EF;padding:20px 12px;">
    <tr><td align="center">
      <table role="presentation" width="520" cellpadding="0" cellspacing="0" style="width:520px;max-width:520px;background:#E8EEF4;border-radius:18px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
        ${header}
        <tr><td style="padding:0 18px 18px;">${blocks}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const thumbAttachments = kind === "publish" || kind === "updates" ? await collectThumbAttachments(publishedItems) : [];

  return {
    html,
    image,
    imageCid: artwork.cid,
    imageName: artwork.name,
    thumbAttachments,
  };
};

const textLines = (label, items, emptyText) => {
  if (!items.length) return emptyText ? [`${label}`, emptyText] : [];
  return [
    label,
    ...items.slice(0, MAX_LINES).map((item) => {
      const pubs = Array.isArray(item.pubs) && item.pubs.length
        ? ` [${item.pubs.map((pub) => `${pub.brand} ✓`).join(" · ")}]`
        : "";
      return `- ${item.title}${item.source ? ` (${item.source})` : ""}${pubs}`;
    }),
  ];
};

const sendMail = async ({ kind, subject, found = [], published = [], showEmpty = false }) => {
  const key = (process.env.RESEND_API_KEY || "").trim();
  const fromEmail = (process.env.RESEND_FROM_EMAIL || "").trim();
  const to = recipients();
  if (!key || !fromEmail || !to.length) {
    log("[Email] Resend is not configured. Skipping.");
    return false;
  }

  const fromName = fromNameFor(kind);
  const { html, image, imageCid, imageName, thumbAttachments } = await buildHtml({
    kind,
    found,
    published,
    showEmpty,
  });
  const text = [
    ...textLines("New", found, showEmpty ? "Nothing new." : ""),
    ...textLines("Published", published, showEmpty ? "Nothing published." : ""),
    ...(published.length
      ? ["", "Already published. This only confirms it was correct.", `${REVIEW_LINK_LABEL}: ${reviewPublishedUrl()}`]
      : []),
  ].join("\n");

  const payload = {
    from: `${fromName} <${fromEmail}>`,
    to,
    subject,
    html,
    text,
  };
  const attachments = [];
  if (image) {
    attachments.push({
      filename: imageName,
      content: image.toString("base64"),
      content_id: imageCid,
      contentId: imageCid,
      content_type: "image/webp",
    });
  }
  if (Array.isArray(thumbAttachments) && thumbAttachments.length) {
    attachments.push(...thumbAttachments);
  }
  if (attachments.length) payload.attachments = attachments;

  await postToResend(key, payload);
  return true;
};

const postToResend = async (key, payload) => {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Resend returned ${response.status}: ${detail.slice(0, 180)}`);
  }
  log(`[Email] Sent "${payload.subject}" to ${payload.to.length} address${payload.to.length === 1 ? "" : "es"}.`);
};

/** Report recipients shown as s***@example.com, for the dashboard. */
export const maskedRecipients = () =>
  recipients().map((address) => {
    const [name, domain] = address.split("@");
    return `${name.slice(0, 1)}***@${domain}`;
  });

/** One plain message to the report recipients. Throws when Resend is not set up. */
export const sendNoticeEmail = async ({ subject, html, text }) => {
  const key = (process.env.RESEND_API_KEY || "").trim();
  const fromEmail = (process.env.RESEND_FROM_EMAIL || "").trim();
  const to = recipients();
  if (!key || !fromEmail || !to.length) {
    throw new Error("Resend is not configured, so no approval email can be sent.");
  }
  await postToResend(key, { from: `${fromNameFor("updates")} <${fromEmail}>`, to, subject, html, text });
};

const remember = (current, keys) => [...current, ...keys].slice(-MAX_SEEN);

export const reportFound = (items) =>
  withState(async () => {
    const incoming = uniqueItems(items);
    if (!incoming.length) return { fresh: 0, sent: false };
    const state = await readState();
    const seen = new Set(state.seenFound || []);
    const fresh = incoming.filter((item) => !seen.has(item.key));
    if (!fresh.length) return { fresh: 0, sent: false };
    const sent = await sendMail({
      kind: "scan",
      subject: `Hilal · ${fresh.length} new`,
      found: fresh,
    });
    if (!sent) return { fresh: fresh.length, sent: false };
    state.seenFound = remember(state.seenFound || [], fresh.map((item) => item.key));
    state.pendingFound = uniqueItems([...(state.pendingFound || []), ...fresh]).slice(-MAX_SEEN);
    await writeJson(STATE_PATH, state);
    return { fresh: fresh.length, sent: true };
  });

/**
 * @param {object[]} items
 * @param {{ fullList?: boolean }} [options] fullList: auto-publish night summary — mail every
 *   lecture in this list (not only unseen), so the email matches what was published.
 */
export const reportPublished = (items, { fullList = false } = {}) =>
  withState(async () => {
    const incoming = uniqueItems(items);
    if (!incoming.length) return { fresh: 0, sent: false };
    const state = await readState();
    const seen = new Set(state.seenPublished || []);
    const fresh = incoming.filter((item) => !seen.has(item.key));
    const toMail = fullList ? incoming : fresh;
    if (!toMail.length) return { fresh: 0, sent: false };
    const sent = await sendMail({
      kind: "publish",
      subject: `Hilal · ${toMail.length} published`,
      published: toMail,
    });
    if (!sent) return { fresh: toMail.length, sent: false };
    state.seenPublished = remember(state.seenPublished || [], toMail.map((item) => item.key));
    state.pendingPublished = uniqueItems([...(state.pendingPublished || []), ...toMail]).slice(-MAX_SEEN);
    await writeJson(STATE_PATH, state);
    return { fresh: toMail.length, sent: true };
  });

export const sendDailyReportIfDue = (now = new Date()) =>
  withState(async () => {
    const clock = sastParts(now);
    if (clock.hour !== 8 || clock.minute < 30 || clock.minute > 34) {
      return { skipped: true, sent: false, fresh: 0 };
    }
    const state = await readState();
    if (state.lastDailyOn === clock.dayKey) {
      return { skipped: true, sent: false, fresh: 0 };
    }
    const found = uniqueItems(state.pendingFound);
    const published = uniqueItems(state.pendingPublished);
    const sent = await sendMail({
      kind: "updates",
      subject: "Hilal · 08:30",
      found,
      published,
      showEmpty: true,
    });
    if (!sent) return { skipped: false, sent: false, fresh: found.length + published.length };
    state.lastDailyOn = clock.dayKey;
    state.pendingFound = [];
    state.pendingPublished = [];
    await writeJson(STATE_PATH, state);
    return { skipped: false, sent: true, fresh: found.length + published.length };
  });

export const startDailyEmailClock = () => {
  const tick = () => {
    void sendDailyReportIfDue().catch((error) => logError(`[Email] Daily report failed: ${error.message}`));
  };
  setInterval(tick, 30_000);
  tick();
  log("[Email] Daily report is set for 08:30 SAST.");
};

export const handleEmailReport = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    const body = await readRequestBody(req);
    const kind = String(body?.kind || "");
    let result = { fresh: 0, sent: false, skipped: false };
    if (kind === "found") {
      result = await reportFound(body.items);
    } else if (kind === "published") {
      result = await reportPublished(body.items, { fullList: Boolean(body?.fullList) });
    } else if (kind === "daily") {
      result = await sendDailyReportIfDue();
    } else {
      sendJson(res, 400, { ok: false, error: "Unknown email report." });
      return true;
    }
    sendJson(res, 200, { ok: true, ...result });
  } catch (error) {
    sendError(res, error);
  }
  return true;
};
