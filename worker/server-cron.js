/**
 * Server-side cron scheduler for automated scan → process → publish.
 * Runs independently of the browser. Works on Railway.
 *
 * Enable via env:
 *   AUTO_SCAN_ENABLED=1
 *   AUTO_SCAN_INTERVAL_MINUTES=60  (default: 60)
 *   AUTO_PUBLISH_DROPBOX=1         (default: 1)
 *   AUTO_PUBLISH_CAPTIVATE=1       (default: 1)
 */

import { resolveFromRoot, readJson, writeJson } from "./captivate/shared.js";
import { executeLocalPublish } from "./local-publish-service.js";

const SCAN_STATE_PATH = resolveFromRoot("data", "auto-scan-state.json");

const readScanState = async () => {
  try {
    return await readJson(SCAN_STATE_PATH);
  } catch {
    return { processedUrls: [], lastScanAt: null };
  }
};

const writeScanState = async (state) => {
  await writeJson(SCAN_STATE_PATH, state);
};

const buildMetadataFromItem = (item) => {
  // Titles come as: "Category • DD-Month-YYYY-Title-Speaker.mp3"
  // or just: "DD-Month-YYYY-Title-Speaker.mp3"
  const rawTitle = item.title || item.audioUrl?.split("/").pop()?.replace(/\.mp3$/i, "").replace(/[-_]/g, " ") || "Unknown";
  
  let category = "";
  let workingTitle = rawTitle;

  // Extract category from "Category • rest" prefix format
  const bulletMatch = rawTitle.match(/^([^•]+)\s*•\s*(.+)/);
  if (bulletMatch) {
    category = bulletMatch[1].trim();
    workingTitle = bulletMatch[2].trim();
  }

  // Extract speaker — look for honorific patterns in the title
  // Titles use hyphens between words: "Moulana-A.S-Khatani"
  let speaker = "";
  const speakerMatch = workingTitle.replace(/\.mp3$/i, "").match(/(Mufti|Moulana|ML|Sheikh|Hazrat|Hajee)[-\s]+[\w.]+(?:[-\s]+[\w.]+){0,3}/i);
  if (speakerMatch) {
    speaker = speakerMatch[0].trim().replace(/-/g, " ");
  }

  // If no category from bullet prefix, try detecting from title/source
  if (!category) {
    const categoryPatterns = [
      { pattern: /jumuah|jummah|jummuah/i, category: "Jumuah" },
      { pattern: /morning|fajr/i, category: "Morning" },
      { pattern: /special/i, category: "Special" },
      { pattern: /ramadaan|ramadan/i, category: "Ramadaan" },
      { pattern: /taraweeh/i, category: "Taraweeh" },
      { pattern: /nikah/i, category: "Nikah" },
      { pattern: /jalsa/i, category: "Jalsa" },
      { pattern: /shubguzari/i, category: "Shubguzari" },
    ];

    for (const { pattern, category: cat } of categoryPatterns) {
      if (pattern.test(workingTitle) || pattern.test(item.source || "")) {
        category = cat;
        break;
      }
    }
  }

  // Clean title: remove .mp3, convert hyphens to spaces
  const cleanTitle = workingTitle.replace(/\.mp3$/i, "").replace(/-/g, " ").trim();

  const yearMatch = cleanTitle.match(/\b(20\d{2})\b/);
  const year = yearMatch ? yearMatch[1] : new Date().getFullYear().toString();

  return {
    title: cleanTitle,
    speaker,
    category,
    album: category,
    year,
    genre: "Lecture",
    thumbnail: "",
  };
};

const isMetadataComplete = (metadata) =>
  Boolean(metadata.title?.trim()) &&
  Boolean(metadata.speaker?.trim()) &&
  Boolean(metadata.category?.trim());

const runAutoScanCycle = async () => {
  const enabled = process.env.AUTO_SCAN_ENABLED === "1";
  if (!enabled) return;

  const publishDropbox = process.env.AUTO_PUBLISH_DROPBOX !== "0";
  const publishCaptivate = process.env.AUTO_PUBLISH_CAPTIVATE !== "0";

  if (!publishDropbox && !publishCaptivate) {
    console.log("[Auto-Scan] No publish destinations enabled, skipping.");
    return;
  }

  console.log(`[Auto-Scan] Starting scan cycle at ${new Date().toISOString()}`);

  const state = await readScanState();
  const processedUrls = new Set(state.processedUrls || []);
  const newProcessedUrls = [];
  let publishedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;

  try {
    // Import scan functions (they work server-side)
    const { scanMasjidSiteSource } = await import("../src/lib/audio-sources/masjid-site.ts");
    
    const summary = await scanMasjidSiteSource({ limit: 30 });
    const items = summary.items || [];

    console.log(`[Auto-Scan] Found ${items.length} items from ${summary.sourceName}`);

    for (const item of items) {
      const audioUrl = item.audioUrl;
      if (!audioUrl) continue;

      // Skip already processed
      if (processedUrls.has(audioUrl)) {
        skippedCount++;
        continue;
      }

      const metadata = buildMetadataFromItem(item);

      if (!isMetadataComplete(metadata)) {
        console.log(`[Auto-Scan] Incomplete metadata for: ${item.title} (missing speaker or category)`);
        skippedCount++;
        continue;
      }

      // Determine if this is a Khatani speaker
      const isKhatani = /khatani/i.test(metadata.speaker);
      const reviewItemId = isKhatani
        ? `auto-${Date.now()}-khatani`
        : `auto-${Date.now()}`;

      console.log(`[Auto-Scan] Publishing: ${metadata.title} [${isKhatani ? "Khatani" : "iHilal"}]`);

      try {
        const records = await executeLocalPublish({
          reviewItemId,
          metadata,
          audioUrl,
          preparedAudioKey: null,
          destinations: {
            cloudDriveEnabled: publishDropbox,
            podcastEnabled: publishCaptivate,
          },
          cloudDriveConfig: {
            provider: "Dropbox",
            archiveFolder: isKhatani
              ? (process.env.DROPBOX_UPLOAD_FOLDER_KHATANI || "/Khatani")
              : (process.env.DROPBOX_UPLOAD_FOLDER_HILAL || "/iHilal"),
            shareUrl: "",
          },
          podcastFeedConfig: { provider: "Captivate" },
        });

        publishedCount++;
        newProcessedUrls.push(audioUrl);
        console.log(`[Auto-Scan] ✅ Published: ${metadata.title} → ${records.map(r => r.destination).join(", ")}`);
      } catch (err) {
        errorCount++;
        console.error(`[Auto-Scan] ❌ Failed: ${metadata.title} — ${err.message}`);
      }

      // Small delay between publishes to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, 2000));
    }
  } catch (err) {
    console.error(`[Auto-Scan] Scan failed:`, err.message);
  }

  // Persist state
  const updatedUrls = [...processedUrls, ...newProcessedUrls];
  // Keep only last 500 URLs to prevent unbounded growth
  const trimmedUrls = updatedUrls.slice(-500);
  await writeScanState({
    processedUrls: trimmedUrls,
    lastScanAt: new Date().toISOString(),
    lastResult: { publishedCount, skippedCount, errorCount },
  });

  console.log(`[Auto-Scan] Cycle complete: ${publishedCount} published, ${skippedCount} skipped, ${errorCount} errors`);
};

export const startServerCron = () => {
  const enabled = process.env.AUTO_SCAN_ENABLED === "1";
  if (!enabled) {
    console.log("[Auto-Scan] Disabled (set AUTO_SCAN_ENABLED=1 to enable)");
    return;
  }

  const intervalMinutes = Number(process.env.AUTO_SCAN_INTERVAL_MINUTES) || 60;
  const intervalMs = intervalMinutes * 60 * 1000;

  console.log(`[Auto-Scan] Enabled — scanning every ${intervalMinutes} minutes`);
  console.log(`[Auto-Scan] Dropbox: ${process.env.AUTO_PUBLISH_DROPBOX !== "0" ? "ON" : "OFF"}`);
  console.log(`[Auto-Scan] Captivate: ${process.env.AUTO_PUBLISH_CAPTIVATE !== "0" ? "ON" : "OFF"}`);

  // Run first scan after 30 seconds (let server fully initialize)
  setTimeout(() => {
    void runAutoScanCycle();
  }, 30_000);

  // Then run on interval
  setInterval(() => {
    void runAutoScanCycle();
  }, intervalMs);
};

// Also expose as an API endpoint so it can be triggered manually
export const handleTriggerAutoScan = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    // Force-run regardless of AUTO_SCAN_ENABLED (this is a manual trigger)
    const prevEnabled = process.env.AUTO_SCAN_ENABLED;
    process.env.AUTO_SCAN_ENABLED = "1";
    await runAutoScanCycle();
    process.env.AUTO_SCAN_ENABLED = prevEnabled;

    const state = await readScanState();
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: true, ...state }));
  } catch (err) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ ok: false, error: err.message }));
  }
  return true;
};
