import { readRequestBody, sendError, sendJson, getRequestUrl } from "../api-utils.mjs";
import { executeLocalPublish } from "../local-publish-service.js";
import {
  approveAutoPublishCard,
  noteRepublish,
  readAutoPublishReview,
  searchAutoPublishCards,
} from "../auto-publish-review.js";

const hilalPublishInput = (card) => ({
  reviewItemId: `auto-republish-${Date.now()}`,
  metadata: {
    title: card.title,
    speaker: card.speaker,
    album: card.album || card.category,
    category: card.category,
    year: card.year,
    genre: card.genre || "Lecture",
    thumbnail: "",
  },
  audioUrl: card.audioUrl,
  preparedAudioKey: null,
  destinations: {
    cloudDriveEnabled: card.publishDropbox !== false,
    podcastEnabled: card.publishCaptivate !== false,
  },
  cloudDriveConfig: {
    provider: "Dropbox",
    archiveFolder: process.env.DROPBOX_UPLOAD_FOLDER_HILAL || "/iHilal",
    shareUrl: "",
  },
  podcastFeedConfig: { provider: "Captivate" },
});

export const handleAutoPublishReview = async (req, res) => {
  if (req.method !== "GET") return false;

  try {
    const query = getRequestUrl(req).searchParams.get("q") || "";
    const { items } = await readAutoPublishReview();
    const visible = searchAutoPublishCards(items, query);
    sendJson(res, 200, { ok: true, items: visible, pendingCount: visible.filter((item) => item.status !== "approved").length });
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

    const records = await executeLocalPublish(hilalPublishInput(card));
    const item = await noteRepublish(id, records);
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
