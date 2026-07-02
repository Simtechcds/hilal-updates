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

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const formatDate = (date) => {
  const d = date instanceof Date ? date : new Date(date);
  const day = d.getDate();
  const mon = MONTHS_SHORT[d.getMonth()];
  const year = String(d.getFullYear()).slice(-2);
  return `${day}-${mon}-${year}`;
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

    // Column order matches CSV: YEAR, DATE, TOPIC, CATEGORY, TOPIC LINK, AUDIO LINK, CAPTIVATE FEED, CAPTIVATE EPISODE ID, SOURCE, DURATION, FILE SIZE, BIT RATE, STATUS
    const row = [
      publishData.year || "",
      publishData.date || formatDate(new Date()),
      publishData.topic || "",
      publishData.category || "",
      // TOPIC LINK = Dropbox link displayed as the title
      publishData.topicLink && publishData.topic
        ? `=HYPERLINK("${publishData.topicLink}","${publishData.topic.replace(/"/g, '""')}")`
        : publishData.topicLink || "",
      // AUDIO LINK = Captivate player link
      publishData.audioLink || "",
      publishData.captivateFeed || "",
      publishData.captivateEpisodeId || "",
      publishData.source || "",
      publishData.duration || "",
      publishData.fileSize || "",
      publishData.bitRate || "",
      publishData.status || "Published",
    ];

    // Use USER_ENTERED for HYPERLINK formulas, but prefix date with ' to force text
    row[1] = `'${row[1]}`;

    const appendResult = await sheets.spreadsheets.values.append({
      spreadsheetId: config.spreadsheetId,
      range: `${cachedTabName}!A:M`,
      valueInputOption: "USER_ENTERED",
      insertDataOption: "INSERT_ROWS",
      requestBody: {
        values: [row],
      },
    });

    // Format the new row: normal font (not bold), centered
    const updatedRange = appendResult.data.updates?.updatedRange;
    if (updatedRange) {
      const rowMatch = updatedRange.match(/(\d+)$/);
      if (rowMatch) {
        const rowIndex = Number(rowMatch[1]) - 1; // 0-based
        const sheetId = Number(config.tabGid) || 0;

        await sheets.spreadsheets.batchUpdate({
          spreadsheetId: config.spreadsheetId,
          requestBody: {
            requests: [
              {
                repeatCell: {
                  range: {
                    sheetId,
                    startRowIndex: rowIndex,
                    endRowIndex: rowIndex + 1,
                    startColumnIndex: 0,
                    endColumnIndex: 13,
                  },
                  cell: {
                    userEnteredFormat: {
                      horizontalAlignment: "CENTER",
                      textFormat: { bold: false, fontSize: 10 },
                    },
                  },
                  fields: "userEnteredFormat(horizontalAlignment,textFormat)",
                },
              },
            ],
          },
        });
      }
    }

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

  // Extract the actual episode ID from the Captivate result file
  let captivatePlayerLink = "";
  let captivateEpisodeId = "";
  if (podcastRecord) {
    captivateEpisodeId = podcastRecord?.id || podcastRecord?.routeId || "";
    try {
      const resultPath = podcastRecord?.resultFilePath;
      if (resultPath) {
        const resultData = await readJson(resolveFromRoot(resultPath));
        const epId = resultData?.episode?.providerEpisodeId;
        if (epId && epId !== "dry-run" && !epId.startsWith("sim_")) {
          captivateEpisodeId = epId;
          captivatePlayerLink = `https://player.captivate.fm/episode/${epId}`;
        }
      }
    } catch {
      // Result file not readable — use what we have
    }
  }

  // Extract fileSize, bitrate, and duration directly from the record's archive data
  // (avoids reading from disk which may fail on ephemeral filesystems like Railway)
  let fileSize = "";
  let bitRate = "";
  let duration = "";

  // First try from the in-memory record (fastest, no disk read)
  if (dropboxRecord?.archiveData) {
    if (dropboxRecord.archiveData.fileSize) {
      const mb = (dropboxRecord.archiveData.fileSize / (1024 * 1024)).toFixed(2);
      fileSize = `${mb} MB`;
    }
    if (dropboxRecord.archiveData.bitrate) bitRate = `${dropboxRecord.archiveData.bitrate}kbps`;
    if (dropboxRecord.archiveData.duration) duration = dropboxRecord.archiveData.duration;
  }

  // Fallback: read from the result file on disk if in-memory data not available
  if ((!fileSize || !bitRate) && dropboxRecord) {
    try {
      const resultPath = dropboxRecord?.resultFilePath;
      if (resultPath) {
        const resultData = await readJson(resolveFromRoot(resultPath));
        const archive = resultData?.archive;
        if (!fileSize && archive?.fileSize) {
          const mb = (archive.fileSize / (1024 * 1024)).toFixed(2);
          fileSize = `${mb} MB`;
        }
        if (!bitRate && archive?.bitrate) bitRate = `${archive.bitrate}kbps`;
        if (!duration && resultData?.duration) duration = resultData.duration;
      }
    } catch {
      // Result file not readable — leave blank
    }
  }

  await logPublishToSheet({
    year: metadata.year || new Date().getFullYear().toString(),
    date: formatDate(new Date()),
    topic: metadata.title || "",
    category: metadata.category || metadata.album || "",
    topicLink: dropboxRecord?.targetUrl || "",
    audioLink: captivatePlayerLink || "",
    captivateFeed: podcastRecord?.targetUrl || "",
    captivateEpisodeId: captivateEpisodeId,
    source: source || (/khatani/i.test(metadata.speaker) ? "Khatani" : "iHilal"),
    duration,
    fileSize,
    bitRate,
    status: anySuccess ? "Published" : "Failed",
  });
};
