/**
 * One door for auto-publish.
 * A lecture already on Captivate is not uploaded and is not mentioned in the mail.
 * The mail lists a lecture only when Captivate's own record says published.
 */

import { lectureDateFromText } from "./published-catalogue.js";

const isSaturday = (isoDate) => Boolean(isoDate) && new Date(`${isoDate}T12:00:00Z`).getUTCDay() === 6;

export const programmeCategory = (parsedCategory, item) => {
  const parsed = String(parsedCategory || "").trim();
  const section = String(item?.section || "").trim();
  const fileName = String(item?.title || "");
  if (/morning\s*discourse/i.test(fileName)) return "Morning";
  if (/after[\s_-]*fajr/i.test(fileName) && !/saturday|shub[\s_-]*g/i.test(fileName)) {
    const day = lectureDateFromText(item?.recordedAt) || lectureDateFromText(fileName) || lectureDateFromText(item?.audioUrl);
    return isSaturday(day) ? "Saturday Morning" : "Special";
  }
  const blob = `${section} ${parsed} ${fileName}`.toLowerCase();

  if (/after\s*as/.test(blob)) return "After Asr";
  if (/after\s*maghrib/.test(blob)) return "After Maghrib";
  if (/haya+tus/.test(blob)) return "Hayatus Sahaba";
  if (/saturday/.test(blob)) return "Saturday Morning";
  if (/jumuah|jummah|jummuah/.test(blob)) return "Jumuah";
  if (/nikah/.test(blob)) return "Nikah";
  if (/taraweeh/.test(blob)) return "Taraweeh";
  if (/special/.test(blob)) return "Special";
  if (/jalsa/.test(blob)) return "Jalsa";
  if (/ramadaan|ramadan/.test(blob)) return "Ramadaan";
  if (/fajr|morning/.test(blob)) return "Morning";
  if (/shub\s*guz/.test(blob)) return "Shubguzari";
  return parsed && parsed !== "Miscellaneous" ? parsed : "";
};

/** Already on the feed, or the feed could not be checked: leave it out of the new-audio mail. */
export const mentionInFoundMail = (catalogueStatus) =>
  catalogueStatus !== "published" && catalogueStatus !== "unchecked";

/**
 * skip-already: on Captivate for that day and programme, or by exact title. Do not upload.
 * skip-unchecked: the feed did not load, or programme/day could not be read. Do not upload.
 * publish: only when the programme feed loaded and has nothing for that day.
 */
export const autoPublishStep = (catalogueStatus) => {
  if (catalogueStatus === "published") return "skip-already";
  if (catalogueStatus === "absent") return "publish";
  return "skip-unchecked";
};

/**
 * Returns the mail line only when the destination the user means has status published.
 * A Dropbox upload with a failed Captivate record is not a published lecture.
 */
export const mailablePublishedItem = ({ records, publishCaptivate, title, key }) => {
  const list = Array.isArray(records) ? records : [];
  const captivateRecord = list.find((record) => record?.destination === "podcast");
  const dropboxRecord = list.find((record) => record?.destination === "cloudDrive");
  const captivatePublished = captivateRecord?.status === "published";
  const dropboxPublished = dropboxRecord?.status === "published";
  const actuallyPublished = publishCaptivate ? captivatePublished : dropboxPublished;
  if (!actuallyPublished) return null;
  return { title, key };
};
