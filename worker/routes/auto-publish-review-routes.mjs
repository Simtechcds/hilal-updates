import { readRequestBody, sendError, sendJson, getRequestUrl } from "../api-utils.mjs";
import { executeLocalPublish } from "../local-publish-service.js";
import {
  approveAutoPublishCard,
  mergePublishedReport,
  noteRepublish,
  readAutoPublishReview,
  searchAutoPublishCards,
} from "../auto-publish-review.js";
import { reportPublished } from "../email-report.js";
import { buildKhataniMetadata, needsKhataniDual } from "../khatani-dual.js";

const hilalPublishInput = (card, { replaceExisting = false, khatani = false } = {}) => ({
  reviewItemId: `auto-republish-${Date.now()}${khatani ? "-khatani" : ""}`,
  replaceExisting,
  metadata: {
    title: card.title,
    speaker: card.speaker,
    album: card.album || card.category,
    category: card.category,
    year: card.year,
    genre: card.genre || "Lecture",
    thumbnail: card.thumbnail || "",
    recordedAt: card.recordedAt || "",
    replaceMatchTitle: card.replaceMatchTitle || "",
  },
  audioUrl: card.audioUrl,
  preparedAudioKey: null,
  destinations: {
    cloudDriveEnabled: card.publishDropbox !== false,
    podcastEnabled: card.publishCaptivate !== false,
  },
  cloudDriveConfig: {
    provider: "Dropbox",
    archiveFolder: khatani
      ? process.env.DROPBOX_UPLOAD_FOLDER_KHATANI || "/Khatani"
      : process.env.DROPBOX_UPLOAD_FOLDER_HILAL || "/iHilal",
    shareUrl: "",
  },
  podcastFeedConfig: { provider: "Captivate" },
});

export const handleAutoPublishReview = async (req, res) => {
  if (req.method === "POST") {
    try {
      const body = await readRequestBody(req);
      const planId = String(body?.planId || "").trim();
      const result = await mergePublishedReport({
        planId,
        groups: Array.isArray(body?.groups) ? body.groups : [],
        group: String(body?.group || "").trim(),
        done: Boolean(body?.done),
        items: Array.isArray(body?.items) ? body.items : [],
        updated: Array.isArray(body?.updated) ? body.updated : [],
        notUpdated: Array.isArray(body?.notUpdated) ? body.notUpdated : [],
        pass: Number(body?.pass) || 1,
        emailSent: Boolean(body?.emailSent),
      });
      let sent = Boolean(body?.emailSent);
      if (result.mailed && !sent) {
        // Full night list — not the “unseen only” filter used for one-off publishes.
        const mail = await reportPublished(result.published, { fullList: true }).catch((error) => {
          console.error(`[Email] Publish note failed: ${error.message}`);
          return { sent: false };
        });
        sent = mail?.sent === true;
        if (sent) {
          await mergePublishedReport({ planId, emailSent: true });
        }
      }
      sendJson(res, 200, {
        ok: true,
        mailed: result.mailed,
        sent,
        published: result.published,
      });
    } catch (error) {
      sendError(res, error, 500, "auto-publish report failed");
    }
    return true;
  }

  if (req.method !== "GET") return false;

  try {
    const query = getRequestUrl(req).searchParams.get("q") || "";
    const { items, run } = await readAutoPublishReview();
    const visible = searchAutoPublishCards(items, query);
    sendJson(res, 200, {
      ok: true,
      items: visible,
      run,
      pendingCount: visible.filter((item) => item.status !== "approved").length,
    });
  } catch (error) {
    sendError(res, error, 500, "auto-publish review read failed");
  }
  return true;
};

export const handleAutoPublishReviewApprove = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    const body = await readRequestBody(req);
    const id = String(body?.id || "").trim();
    if (!id) throw new Error("Missing review card id.");
    const item = await approveAutoPublishCard(id);
    if (!item) {
      sendJson(res, 404, { ok: false, error: "That auto-published lecture is no longer in the review list." });
      return true;
    }
    sendJson(res, 200, { ok: true, item });
  } catch (error) {
    sendError(res, error, 500, "auto-publish review approve failed");
  }
  return true;
};

export const handleAutoPublishReviewRepublish = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    const body = await readRequestBody(req);
    const id = String(body?.id || "").trim();
    if (!id) throw new Error("Missing review card id.");

    const { items } = await readAutoPublishReview();
    const card = items.find((entry) => entry.id === id);
    if (!card) {
      sendJson(res, 404, { ok: false, error: "That auto-published lecture is no longer in the review list." });
      return true;
    }
    if (!card.audioUrl) {
      sendJson(res, 400, { ok: false, error: "This card has no audio link, so it cannot be sent again." });
      return true;
    }

    const edits = {
      title: String(body?.title || "").trim(),
      speaker: String(body?.speaker || "").trim(),
      category: String(body?.category || "").trim(),
      year: String(body?.year || "").trim(),
      audioUrl: String(body?.audioUrl || "").trim(),
    };
    const nextCard = {
      ...card,
      title: edits.title || card.title,
      speaker: edits.speaker || card.speaker,
      category: edits.category || card.category,
      album: edits.category || card.album || card.category,
      year: edits.year || card.year,
      audioUrl: edits.audioUrl || card.audioUrl,
      replaceMatchTitle: card.title,
    };
    const hilalRecords = await executeLocalPublish(hilalPublishInput(nextCard, { replaceExisting: true }));
    let records = [...hilalRecords];
    if (needsKhataniDual(nextCard.speaker, nextCard.title, nextCard.audioUrl)) {
      const khataniMeta = buildKhataniMetadata(nextCard);
      const khataniRecords = await executeLocalPublish(
        hilalPublishInput(
          { ...nextCard, ...khataniMeta, replaceMatchTitle: card.title },
          { replaceExisting: true, khatani: true },
        ),
      );
      records = [...records, ...khataniRecords];
    }
    const item = await noteRepublish(id, records, undefined, {
      title: edits.title,
      speaker: edits.speaker,
      category: edits.category,
      year: edits.year,
      audioUrl: edits.audioUrl,
    });
    const failed = (Array.isArray(records) ? records : []).filter((record) => record?.status === "failed");
    sendJson(res, 200, {
      ok: failed.length === 0,
      item,
      error: failed[0]?.errorMessage || "",
    });
  } catch (error) {
    sendError(res, error, 500, "auto-publish review republish failed");
  }
  return true;
};

const metadataForReplacement = async ({ title, section, recordedAt }) => {
  const { parseAudioTitle } = await import("../../src/lib/audio-utils.ts");
  const { programmeCategory } = await import("../publish-guard.js");
  const rawTitle = section && !String(title).includes("•") ? `${section} • ${title}` : title;
  const parsed = parseAudioTitle(rawTitle);
  const category = programmeCategory(parsed.category, { title, section, recordedAt });
  const cleanTitle = String(parsed.cleanTitle || title).replace(/\.mp3$/i, "").trim();
  const yearMatch = cleanTitle.match(/\b(20\d{2})\b/);
  return {
    title: cleanTitle,
    speaker: String(parsed.speaker || "").trim(),
    category,
    album: category,
    year: parsed.year || (yearMatch ? yearMatch[1] : String(new Date().getFullYear())),
    genre: "Lecture",
    thumbnail: "",
    recordedAt: recordedAt || "",
  };
};

export const handleReplacePublished = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    const body = await readRequestBody(req);
    const title = String(body?.title || "").trim();
    const audioUrl = String(body?.audioUrl || "").trim();
    const section = String(body?.section || "").trim();
    const recordedAt = String(body?.recordedAt || "").trim();
    if (!title) throw new Error("Choose the published lecture to replace.");
    if (!audioUrl) throw new Error("Choose the audio that should replace it.");

    const metadata = await metadataForReplacement({ title, section, recordedAt });
    if (!metadata.category || metadata.category === "Shubguzari") {
      sendJson(res, 400, {
        ok: false,
        error: "This lecture is not in a specific category, such as After Asr, so the old audio was not removed.",
      });
      return true;
    }

    const records = await executeLocalPublish({
      ...hilalPublishInput({ ...metadata, audioUrl }, { replaceExisting: true }),
      reviewItemId: `replace-published-${Date.now()}`,
    });
    const failed = (Array.isArray(records) ? records : []).filter((record) => record?.status === "failed");
    if (failed.length > 0) {
      sendJson(res, 200, { ok: false, error: failed[0]?.errorMessage || "The old audio could not be replaced." });
      return true;
    }
    sendJson(res, 200, { ok: true });
  } catch (error) {
    sendError(res, error, 500, "replace published audio failed");
  }
  return true;
};
