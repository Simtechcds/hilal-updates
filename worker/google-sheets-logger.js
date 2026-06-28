/**
 * Google Sheets publish logger.
 * Appends a row to the configured sheet after each successful publish.
 *
 * Headers: YEAR | DATE | TOPIC | CATEGORY | TOPIC LINK | AUDIO LINK | CAPTIVATE FEED | CAPTIVATE EPISODE ID | SOURCE | DURATION | FILE SIZE | BIT RATE | STATUS
 */

import { google } from "googleapis";
import { readJson, resolveFromRoot } from "./captivate/shared.js";

let sheetsClient = null;
let authClient = null;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const formatDate = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getDate()}-${MONTHS[d.getMonth()]}-${d.getFullYear()}`;
};

const getSheetConfig = () => ({
  spreadsheetId: process.env.GOOGLE_SHEET_ID,
  tabGid: process.env.GOOGLE_SHEET_TAB_GID,
  serviceAccountPath: process.env.GOOGLE_SERVICE_ACCOUNT_PATH
    ? resolveFromRoot(process.env.GOOGLE_SERVICE_ACCOUNT_PATH)
    : null,
  serviceAccountJson: process.env.GOOGLE_SERVICE_ACCOUNT_JSON,
});

const getAuth = async () => {
  if (authClient) return authClient;

  const config = getSheetConfig();
  let credentials;

  if (config.serviceAccountJson) {
    credentials = JSON.parse(config.serviceAccountJson);
  } else if (config.serviceAccountPath) {
    credentials = await readJson(config.serviceAccountPath);
  } else {
    throw new Error("No Google service account configured (set GOOGLE_SERVICE_ACCOUNT_PATH or GOOGLE_SERVICE_ACCOUNT_JSON).");
  }

  authClient = new google.auth.GoogleAuth({
    credentials,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  return authClient;
};

const getSheetsClient = async () => {
  if (sheetsClient) return sheetsClient;
  const auth = await getAuth();
  sheetsClient = google.sheets({ version: "v4", auth });
  return sheetsClient;
};

/**
 * Resolve the sheet tab name from GID.
 * Google Sheets API uses tab names, not GIDs, for range references.
 */
const resolveTabName = async (sheets, spreadsheetId, gid) => {
  const meta = await sheets.spreadsheets.get({ spreadsheetId, fields: "sheets.properties" });
  const tab = meta.data.sheets?.find(
    (s) => String(s.properties?.sheetId) === String(gid),
  );
  return tab?.properties?.title || "Sheet1";
};

let cachedTabName = null;

/**
 * Append a publish result to Google Sheets.
 * @param {Object} publishData - The publish data to log
 */
export const logPublishToSheet = async (publishData) => {
  const config = getSheetConfig();

  if (!config.spreadsheetId) {
    return; // Silently skip if not configured
  }

  try {
    const sheets = await getSheetsClient();

    if (!cachedTabName) {
      cachedTabName = await resolveTabName(sheets, config.spreadsheetId, config.tabGid);
    }

    const row = [
      publishData.year || "",
      publishData.date || formatDate(new Date()),
      publishData.topic || "",
      publishData.category || "",
      publishData.topicLink || "",
      publishData.audioLink || "",
      publishData.captivateFeed || "",
      publishData.captivateEpisodeId || "",
      publishData.source || "",
      publishData.duration || "",
      publishData.fileSize || "",
      publishData.bitRate || "",
      publishData.status || "Published",
    ];

    await sheets.spreadsheets.values.append({
      spreadsheetId: config.spreadsheetId,
      range: `${cachedTabName}!A:M`,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [row],
      },
    });

    console.log(`[Sheets] ✅ Logged: ${publishData.topic}`);
  } catch (err) {
    console.error(`[Sheets] ❌ Failed to log: ${err.message}`);
  }
};

/**
 * Build sheet row data from publish records.
 * Called after executeLocalPublish returns records.
 */
export const logPublishRecordsToSheet = async (records, { metadata, audioUrl, source }) => {
  if (!process.env.GOOGLE_SHEET_ID) return;

  const dropboxRecord = records.find((r) => r.destination === "cloudDrive");
  const podcastRecord = records.find((r) => r.destination === "podcast");

  // Only log if at least one destination succeeded
  if (!dropboxRecord && !podcastRecord) return;
  const anySuccess = records.some((r) => r.status === "published");
  if (!anySuccess) return;

  await logPublishToSheet({
    year: metadata.year || new Date().getFullYear().toString(),
    date: formatDate(new Date()),
    topic: metadata.title || "",
    category: metadata.category || metadata.album || "",
    topicLink: dropboxRecord?.targetUrl || "",
    audioLink: audioUrl || "",
    captivateFeed: podcastRecord?.targetUrl || "",
    captivateEpisodeId: podcastRecord?.routeId || "",
    source: source || (/khatani/i.test(metadata.speaker) ? "Khatani" : "iHilal"),
    duration: "",
    fileSize: dropboxRecord?.targetLabel ? "" : "",
    bitRate: "64kbps",
    status: anySuccess ? "Published" : "Failed",
  });
};
