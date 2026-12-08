/**
 * Server-side cron scheduler for automated scan → process → publish.
 * Runs independently of the browser. Works on Railway.
 *
 * Logic:
 * 1. Scans Masjid Site, MEGA, and Mixlr. The new-audio mail lists all three.
 * 2. Keeps only lectures from about the last 31 days (no backdated backlog).
 * 3. Deduplicates: if same title appears in both, prefers masjid site
 * 4. Only processes NEW items (tracks processed titles to avoid re-publishing)
 * 5. Khatani in the name also publishes to the Khatani Dropbox folder and shows
 * 6. Extracts metadata (speaker, category) from title
 *
 * Enable via env:
 *   AUTO_SCAN_ENABLED=1
 *   AUTO_SCAN_INTERVAL_MINUTES=60  (default: 60)
 *   AUTO_PUBLISH_DROPBOX=1         (default: 1)
 *   AUTO_PUBLISH_CAPTIVATE=1       (default: 1)
 */

import { resolveFromRoot, readJson, writeJson } from "./captivate/shared.js";
import { executeLocalPublish } from "./local-publish-service.js";
import { logPublishRecordsToSheet } from "./google-sheets-logger.js";
import { reportFound, reportPublished } from "./email-report.js";
import { loadKhataniCatalogue, loadPublishedCatalogue, khataniCatalogueStatus, publishedCatalogueStatus } from "./published-catalogue.js";
import { autoPublishStep, mailablePublishedItem, mentionInFoundMail, programmeCategory } from "./publish-guard.js";
import { buildKhataniMetadata, needsKhataniDual } from "./khatani-dual.js";
import { publishedMailDestinations, serializeMailPubs } from "./publish-mail-destinations.js";
import { AUTO_PUBLISH_WINDOW_DAYS, lectureStampMs, withinAutoPublishWindow } from "./publish-window.js";
import { log, logWarn, logError } from "./worker-logger.js";
import { recordAutoPublished, recordAutoRun } from "./auto-publish-review.js";
import { containersForCounts, itemInContainer, publishGroupOf } from "./publish-plan.js";
import { withDeadline } from "./run-deadline.js";

const SCAN_STATE_PATH = resolveFromRoot("data", "auto-scan-state.json");
/** Delay between sequential publishes to avoid API rate limiting / path conflicts. */
const PUBLISH_DELAY_MS = 8_000;
/** Stop publishing and save progress. Modal's hard stop is 20 minutes. */
const CYCLE_CUTOFF_MS = 16 * 60 * 1000;

const readScanState = async () => {
  try {
    return await readJson(SCAN_STATE_PATH);
  } catch {
    return { processedTitles: [], processedUrls: [], lastScanAt: null };
  }
};

const writeScanState = async (state) => {
  await writeJson(SCAN_STATE_PATH, state);
};

/**
 * Normalize a title/filename into a deduplication key.
 * Strips extension, lowercases, removes extra whitespace.
 */
const normalizeDedupeKey = (title) =>
  String(title || "")
    .replace(/\.mp3$/i, "")
    .replace(/^(Jumuah|Special|Fajr|Morning)\s*•\s*/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Published or already-on-Captivate items. Large enough that a MEGA file is never
// dropped and checked again while it is still in the saved list.
const PROCESSED_LIMIT = 5000;

/** A MEGA file keeps its id when the session fixes its link or name. */
const megaLedgerKey = (item) => (item?.megaFileId ? `mega:${item.megaFileId}` : null);

/**
 * Same title parse as the Import screen, so Fajr becomes Morning and the
 * speaker is taken from the filename.
 */
const buildMetadataFromItem = (item, parseAudioTitle) => {
  const fileTitle = item.title || item.audioUrl?.split("/").pop()?.replace(/\.mp3$/i, "") || "Unknown";
  const section = String(item.section || "").trim();
  const rawTitle = section && !fileTitle.includes("•") ? `${section} • ${fileTitle}` : fileTitle;
  const parsed = parseAudioTitle ? parseAudioTitle(rawTitle) : { cleanTitle: rawTitle, speaker: "", category: "", year: "" };
  const category = programmeCategory(parsed.category, item);
  const speaker = String(parsed.speaker || "").trim();
  const title = String(parsed.cleanTitle || rawTitle).replace(/\.mp3$/i, "").trim();
  const yearMatch = title.match(/\b(20\d{2})\b/);

  return {
    title,
    speaker,
    category,
    album: category,
    year: parsed.year || (yearMatch ? yearMatch[1] : new Date().getFullYear().toString()),
    genre: "Lecture",
    thumbnail: "",
  };
};

const isMetadataComplete = (metadata) =>
  Boolean(metadata.title?.trim()) &&
  Boolean(metadata.speaker?.trim()) &&
  Boolean(metadata.category?.trim());

const SOURCE_LABELS = {
  "masjid-site": "Masjid Site",
  "mega-drive": "MEGA",
  mixlr: "Mixlr",
};

const EMAIL_PROVIDERS = new Set(Object.keys(SOURCE_LABELS));
const PUBLISH_PROVIDERS = new Set(["masjid-site", "mega-drive"]);

const sourceLabel = (provider, item) => {
  const base = SOURCE_LABELS[provider] || provider;
  const section = String(item?.section || "").trim();
  return section ? `${base} · ${section}` : base;
};

const recordedMs = (item, metadata = {}) => {
  const fromLecture = lectureStampMs(item, metadata);
  if (fromLecture) return fromLecture;
  const raw = item?.recordedAt;
  if (raw) {
    const parsed = Date.parse(String(raw).includes("T") ? raw : String(raw).replace(" ", "T"));
    if (Number.isFinite(parsed)) return parsed;
  }
  return item?.megaTimestamp && Number.isFinite(item.megaTimestamp) ? item.megaTimestamp : 0;
};

/**
 * Deduplicate items from multiple sources.
 * Priority: masjid-site > livemasjid > mega-drive
 * Key: normalized title (same audio has same filename across sources)
 */
const deduplicateItems = (allItems) => {
  const SOURCE_PRIORITY = { "masjid-site": 1, "livemasjid": 2, "mega-drive": 3 };
  const seen = new Map(); // dedupeKey → { item, priority }

  for (const { item, provider } of allItems) {
    const key = normalizeDedupeKey(item.title);
    if (!key) continue;

    const priority = SOURCE_PRIORITY[provider] ?? 99;
    const existing = seen.get(key);

    if (!existing || priority < existing.priority) {
      seen.set(key, { item, provider, priority });
    }
  }

  return [...seen.values()];
};

/** publish: false scans and collects found items without uploading anything. */
const readStateFile = async (file) => {
  try {
    return await readJson(file);
  } catch {
    return { processedTitles: [], processedUrls: [], lastScanAt: null };
  }
};

export const runAutoScanCycle = async ({
  forceEnabled = false,
  reportEmail = true,
  publish = true,
  deadlineAt,
  assessOnly = false,
  publishContainer = "all",
  reviewPath,
  statePath,
  appendRun = false,
} = {}) => {
  const enabled = forceEnabled || process.env.AUTO_SCAN_ENABLED === "1";
  if (!enabled) return;

  const publishDropbox = process.env.AUTO_PUBLISH_DROPBOX !== "0";
  const publishCaptivate = process.env.AUTO_PUBLISH_CAPTIVATE !== "0";

  if (!publishDropbox && !publishCaptivate) {
    log("[Auto-Scan] No publish destinations enabled, skipping.");
    return;
  }

  const startedAt = Date.now();
  const cutoffAt = Number.isFinite(deadlineAt) ? deadlineAt : startedAt + CYCLE_CUTOFF_MS;
  const cutoffReached = () => Date.now() >= cutoffAt;
  const withinDeadline = (work) =>
    Number.isFinite(deadlineAt) ? withDeadline(work, cutoffAt - Date.now()) : work();
  log(`[Auto-Scan] Starting scan cycle at ${new Date().toISOString()}`);

  const stateFile = statePath || SCAN_STATE_PATH;
  const mainState = await readStateFile(SCAN_STATE_PATH);
  const ownState = stateFile === SCAN_STATE_PATH ? mainState : await readStateFile(stateFile);
  const processedTitles = new Set([...(mainState.processedTitles || []), ...(ownState.processedTitles || [])]);
  // Also keep legacy processedUrls for backwards compatibility
  const processedUrls = new Set([...(mainState.processedUrls || []), ...(ownState.processedUrls || [])]);
  const newProcessedTitles = [];
  const newProcessedUrls = [];
  const isProcessed = (item, dedupeKey) =>
    processedTitles.has(dedupeKey) || processedUrls.has(item.audioUrl) || processedUrls.has(megaLedgerKey(item));
  const markProcessed = (item, dedupeKey) => {
    newProcessedTitles.push(dedupeKey);
    newProcessedUrls.push(item.audioUrl);
    if (megaLedgerKey(item)) newProcessedUrls.push(megaLedgerKey(item));
  };
  let publishedCount = 0;
  let skippedCount = 0;
  let errorCount = 0;
  const foundItems = [];
  const publishedItems = [];
  const updatedReview = [];
  const notUpdatedReview = [];
  let stoppedForCutoff = false;
  let waitingCount = 0;
  const groupCounts = { morning: 0, shubguzari: 0, jumuah: 0, other: 0 };
  const noteNotUpdated = (title, source, reason) => {
    notUpdatedReview.push({ title: title || "Untitled", source, reason });
  };

  const persistProgress = async () => {
    const allTitles = [...new Set([...processedTitles, ...newProcessedTitles])].slice(-PROCESSED_LIMIT);
    const allUrls = [...new Set([...processedUrls, ...newProcessedUrls])].slice(-PROCESSED_LIMIT);
    await writeJson(stateFile, {
      processedTitles: allTitles,
      processedUrls: allUrls,
      lastScanAt: new Date().toISOString(),
      lastResult: { publishedCount, skippedCount, errorCount, stoppedForCutoff },
    });
  };

  try {
    // Scan all sources
    const allItems = [];

    // 1. Masjid Site (priority source)
    try {
      const { scanMasjidSiteSource } = await import("../src/lib/audio-sources/masjid-site.js");
      const masjidSummary = await withinDeadline(() => scanMasjidSiteSource({ limit: 30 }));
      const masjidItems = masjidSummary.items || [];
      log(`[Auto-Scan] Masjid Site: ${masjidItems.length} items`);
      for (const item of masjidItems) {
        allItems.push({ item, provider: "masjid-site" });
      }
    } catch (err) {
      logError(`[Auto-Scan] Masjid Site scan failed: ${err.message}`);
    }

    // 2. MEGA Drive
    try {
      const { scanMegaDriveSource } = await import("../src/lib/audio-sources/mega-drive.js");
      const megaSummary = await withinDeadline(() => scanMegaDriveSource({ limit: 30 }));
      const megaItems = megaSummary.items || [];
      log(`[Auto-Scan] MEGA Drive: ${megaItems.length} items`);
      for (const item of megaItems) {
        allItems.push({ item, provider: "mega-drive" });
      }
    } catch (err) {
      logError(`[Auto-Scan] MEGA scan failed: ${err.message}`);
    }

    // 3. Mixlr — mail only. Publishing stays on Masjid Site and MEGA.
    try {
      const { scanMixlrSource } = await import("../src/lib/audio-sources/mixlr.js");
      const mixlrSummary = await withinDeadline(() => scanMixlrSource());
      const mixlrItems = mixlrSummary.items || [];
      log(`[Auto-Scan] Mixlr: ${mixlrItems.length} items`);
      for (const item of mixlrItems) {
        allItems.push({ item, provider: "mixlr" });
      }
    } catch (err) {
      logError(`[Auto-Scan] Mixlr scan failed: ${err.message}`);
    }

    let parseAudioTitle = null;
    try {
      ({ parseAudioTitle } = await import("../src/lib/audio-utils.ts"));
    } catch (err) {
      logError(`[Auto-Scan] Title parser unavailable: ${err.message}`);
    }

    const catalogue = await withinDeadline(() => loadPublishedCatalogue()).catch((err) => {
      logError(`[Auto-Scan] Captivate catalogue check failed: ${err.message}`);
      return { keys: new Set(), titles: new Set(), failed: new Set(["morning", "jumuah", "special", "nikah", "taraweeh", "after asr", "after maghrib", "hayatus sahaba", "saturday morning", "jalsa"]) };
    });
    const khataniCatalogue = await withinDeadline(() => loadKhataniCatalogue()).catch((err) => {
      logError(`[Auto-Scan] Khatani catalogue check failed: ${err.message}`);
      return { keys: new Set(), titles: new Set(), failed: new Set(["jumuah", "fajr advices", "ramadaan", "special", "ijtima", "exclusive"]) };
    });

    const publishNeeds = (item, metadata) => {
      if (!withinAutoPublishWindow(item, metadata)) {
        return {
          dual: false,
          khataniMeta: null,
          hilalStep: "skip-already",
          khataniStep: "skip-already",
          doHilal: false,
          doKhatani: false,
          recent: false,
        };
      }
      const dual = needsKhataniDual(metadata.speaker, metadata.title, item?.title, item?.audioUrl);
      const khataniMeta = dual ? buildKhataniMetadata(metadata) : null;
      const hilalStep = autoPublishStep(publishedCatalogueStatus(catalogue, item, metadata));
      const khataniStep = dual
        ? autoPublishStep(khataniCatalogueStatus(khataniCatalogue, item, khataniMeta))
        : "skip-already";
      return {
        dual,
        khataniMeta,
        hilalStep,
        khataniStep,
        doHilal: hilalStep === "publish",
        doKhatani: dual && khataniStep === "publish",
        recent: true,
      };
    };

    for (const { item, provider } of allItems) {
      if (!EMAIL_PROVIDERS.has(provider)) continue;
      const audioUrl = item.audioUrl;
      if (!audioUrl) continue;
      const metadata = buildMetadataFromItem(item, parseAudioTitle);
      if (!withinAutoPublishWindow(item, metadata)) continue;
      const dedupeKey = normalizeDedupeKey(item.title);
      if (isProcessed(item, dedupeKey)) continue;
      if (!mentionInFoundMail(publishedCatalogueStatus(catalogue, item, metadata))) continue;
      foundItems.push({
        title: item.title,
        source: sourceLabel(provider, item),
        key: audioUrl,
        recordedMs: recordedMs(item, metadata),
      });
    }
    foundItems.sort((left, right) => (right.recordedMs || 0) - (left.recordedMs || 0));

    // Deduplicate — prefer masjid site over MEGA. Only recent lectures enter the publish queue.
    const uniqueItems = deduplicateItems(allItems);
    const recentItems = uniqueItems
      .map((entry) => ({
        ...entry,
        metadata: buildMetadataFromItem(entry.item, parseAudioTitle),
      }))
      .filter((entry) => withinAutoPublishWindow(entry.item, entry.metadata))
      .sort((left, right) => recordedMs(right.item, right.metadata) - recordedMs(left.item, left.metadata));
    log(
      `[Auto-Scan] After dedup: ${uniqueItems.length} unique items (from ${allItems.length} total); ${recentItems.length} in the last ${AUTO_PUBLISH_WINDOW_DAYS} days.`,
    );

    const queue = publish || assessOnly ? recentItems : [];
    const noteWaiting = (fromIndex) => {
      for (const rest of queue.slice(fromIndex)) {
        if (!PUBLISH_PROVIDERS.has(rest.provider) || !rest.item?.audioUrl) continue;
        const restMeta = rest.metadata || buildMetadataFromItem(rest.item, parseAudioTitle);
        if (!itemInContainer(publishGroupOf(rest.item, restMeta), publishContainer)) continue;
        const key = normalizeDedupeKey(rest.item.title);
        const waitingNeeds = publishNeeds(rest.item, restMeta);
        if (!waitingNeeds.doHilal && !waitingNeeds.doKhatani) continue;
        if (isProcessed(rest.item, key) && !waitingNeeds.doKhatani) continue;
        waitingCount += 1;
        noteNotUpdated(
          restMeta.title || rest.item.title,
          sourceLabel(rest.provider, rest.item),
          "Still waiting. The next container will publish it.",
        );
      }
    };

    for (let index = 0; index < queue.length; index += 1) {
      const { item, provider, metadata: queuedMeta } = queue[index];
      if (!assessOnly && cutoffReached()) {
        stoppedForCutoff = true;
        log("[Auto-Scan] Cutoff reached. Saving progress and stopping.");
        noteWaiting(index);
        break;
      }

      if (!PUBLISH_PROVIDERS.has(provider)) continue;

      const audioUrl = item.audioUrl;
      if (!audioUrl) continue;

      const metadata = queuedMeta || buildMetadataFromItem(item, parseAudioTitle);
      const group = publishGroupOf(item, metadata);
      if (!itemInContainer(group, publishContainer)) continue;

      const dedupeKey = normalizeDedupeKey(item.title);
      const needs = publishNeeds(item, metadata);
      if (!needs.recent) {
        skippedCount++;
        continue;
      }
      if (assessOnly) {
        if (isProcessed(item, dedupeKey) && !needs.doKhatani) continue;
        if ((needs.doHilal || needs.doKhatani) && isMetadataComplete(metadata)) groupCounts[group] += 1;
        continue;
      }

      if (isProcessed(item, dedupeKey) && !needs.doKhatani) {
        skippedCount++;
        continue;
      }
      if (!needs.doHilal && !needs.doKhatani) {
        if (needs.hilalStep === "skip-already") {
          log(`[Auto-Scan] Already on Captivate: ${metadata.title || item.title}`);
          noteNotUpdated(metadata.title || item.title, sourceLabel(provider, item), "Already on Captivate");
          markProcessed(item, dedupeKey);
          await persistProgress();
        } else if (needs.hilalStep === "skip-unchecked" || needs.khataniStep === "skip-unchecked") {
          log(`[Auto-Scan] Skipped (Captivate feed not checked): ${item.title}`);
          noteNotUpdated(item.title, sourceLabel(provider, item), "Captivate feed was not checked");
        }
        skippedCount++;
        continue;
      }
      if (needs.doHilal && needs.hilalStep === "skip-unchecked") {
        log(`[Auto-Scan] Skipped (Captivate feed not checked): ${item.title}`);
        noteNotUpdated(item.title, sourceLabel(provider, item), "Captivate feed was not checked");
        skippedCount++;
        continue;
      }
      if (needs.doKhatani && needs.khataniStep === "skip-unchecked" && !needs.doHilal) {
        log(`[Auto-Scan] Skipped (Khatani feed not checked): ${item.title}`);
        noteNotUpdated(item.title, sourceLabel(provider, item), "Khatani Captivate feed was not checked");
        skippedCount++;
        continue;
      }

      if (!isMetadataComplete(metadata)) {
        log(`[Auto-Scan] Skipped (incomplete metadata): ${item.title}`);
        noteNotUpdated(item.title, sourceLabel(provider, item), "Speaker or category is missing");
        skippedCount++;
        continue;
      }

      const reviewItemId = `auto-${Date.now()}`;
      const destinations = {
        cloudDriveEnabled: publishDropbox,
        podcastEnabled: publishCaptivate,
      };
      const podcastFeedConfig = { provider: "Captivate" };
      const dualLabel = needs.doHilal && needs.doKhatani
        ? "Hilal + Khatani"
        : needs.doKhatani
          ? "Khatani"
          : "Hilal";

      log(`[Auto-Scan] Publishing: ${metadata.title} (${dualLabel}, from ${provider})`);

      try {
        let hilalRecords = [];
        let khataniRecords = [];

        if (needs.doHilal) {
          hilalRecords = await withinDeadline(() => executeLocalPublish({
            reviewItemId,
            metadata,
            audioUrl,
            preparedAudioKey: null,
            destinations,
            cloudDriveConfig: {
              provider: "Dropbox",
              archiveFolder: process.env.DROPBOX_UPLOAD_FOLDER_HILAL || "/iHilal",
              shareUrl: "",
            },
            podcastFeedConfig,
          }));
          const hilalOk = mailablePublishedItem({
            records: hilalRecords,
            publishCaptivate,
            title: metadata.title,
            key: audioUrl || dedupeKey,
          });
          if (!hilalOk) {
            errorCount++;
            const captivateRecord = hilalRecords.find((record) => record.destination === "podcast");
            const reason = captivateRecord?.errorMessage || "Captivate did not publish";
            noteNotUpdated(metadata.title || item.title, sourceLabel(provider, item), reason);
            logError(`[Auto-Scan] Not published (Hilal): ${metadata.title} — ${reason}`);
            continue;
          }
          logPublishRecordsToSheet(hilalRecords, { metadata, audioUrl, source: "iHilal" })
            .catch((err) => logError(`[Auto-Scan] Sheets log failed: ${err.message}`));
        }

        if (needs.doKhatani) {
          if (needs.doHilal) {
            await new Promise((resolve) => setTimeout(resolve, PUBLISH_DELAY_MS));
          }
          khataniRecords = await withinDeadline(() => executeLocalPublish({
            reviewItemId: `${reviewItemId}-khatani`,
            metadata: needs.khataniMeta,
            audioUrl,
            preparedAudioKey: null,
            destinations,
            cloudDriveConfig: {
              provider: "Dropbox",
              archiveFolder: process.env.DROPBOX_UPLOAD_FOLDER_KHATANI || "/Khatani",
              shareUrl: "",
            },
            podcastFeedConfig,
          }));
          const khataniOk = mailablePublishedItem({
            records: khataniRecords,
            publishCaptivate,
            title: metadata.title,
            key: `${audioUrl || dedupeKey}-khatani`,
          });
          if (!khataniOk) {
            errorCount++;
            const captivateRecord = khataniRecords.find((record) => record.destination === "podcast");
            const reason = captivateRecord?.errorMessage || "Khatani Captivate did not publish";
            noteNotUpdated(metadata.title || item.title, sourceLabel(provider, item), reason);
            logError(`[Auto-Scan] Not published (Khatani): ${metadata.title} — ${reason}`);
            if (!needs.doHilal) continue;
          } else {
            logPublishRecordsToSheet(khataniRecords, {
              metadata: needs.khataniMeta,
              audioUrl,
              source: "Khatani",
            }).catch((err) => logError(`[Auto-Scan] Sheets log failed: ${err.message}`));
          }
        }

        const records = [...hilalRecords, ...khataniRecords];
        const hilalMailed = needs.doHilal
          ? mailablePublishedItem({
              records: hilalRecords,
              publishCaptivate,
              title: metadata.title,
              key: audioUrl || dedupeKey,
            })
          : null;
        const khataniMailed =
          needs.doKhatani &&
          mailablePublishedItem({
            records: khataniRecords,
            publishCaptivate,
            title: metadata.title,
            key: `${audioUrl || dedupeKey}-khatani`,
          });
        if (!hilalMailed && !khataniMailed) {
          continue;
        }

        const pubs = serializeMailPubs(
          publishedMailDestinations({
            hilalPublished: Boolean(hilalMailed),
            khataniPublished: Boolean(khataniMailed),
            hilalCategory: metadata.category,
            khataniThumbnail: needs.khataniMeta?.thumbnail || "",
          }),
        );
        const mailed = {
          title: metadata.title,
          key: audioUrl || dedupeKey,
          source: `${sourceLabel(provider, item)}${khataniMailed ? " · Khatani" : ""}`,
          category: metadata.category || "",
          ...(pubs.length ? { pubs } : {}),
        };

        publishedCount++;
        publishedItems.push(mailed);
        updatedReview.push({
          title: metadata.title || item.title,
          source: mailed.source,
          category: metadata.category || "",
          ...(pubs.length ? { pubs } : {}),
        });
        markProcessed(item, dedupeKey);
        await recordAutoPublished({
          metadata,
          audioUrl,
          source: `${sourceLabel(provider, item)}${needs.doKhatani ? " · Khatani" : ""}`,
          reviewItemId,
          records,
          publishDropbox,
          publishCaptivate,
        }, reviewPath).catch((err) => logError(`[Auto-Scan] Review card was not saved: ${err.message}`));
        log(`[Auto-Scan] Published: ${metadata.title} → ${records.map((record) => `${record.destination}:${record.status}`).join(", ")}`);
      } catch (err) {
        const deadlineStop = /send its email/i.test(String(err?.message || ""));
        if (deadlineStop) {
          // Treat like a cutoff so a follow-up container publishes this file and any after it.
          stoppedForCutoff = true;
          noteNotUpdated(
            metadata.title || item.title,
            sourceLabel(provider, item),
            "Still waiting. The next container will publish it.",
          );
          waitingCount += 1;
          log(`[Auto-Scan] Cutoff reached during publish. Saving progress and stopping.`);
          noteWaiting(index + 1);
          logError(`[Auto-Scan] Failed: ${metadata.title} — ${err.message}`);
          break;
        }
        errorCount++;
        noteNotUpdated(metadata.title || item.title, sourceLabel(provider, item), err.message);
        logError(`[Auto-Scan] Failed: ${metadata.title} — ${err.message}`);
      }

      await persistProgress();

      if (cutoffReached()) {
        stoppedForCutoff = true;
        log("[Auto-Scan] Cutoff reached. Saving progress and stopping.");
        noteWaiting(index + 1);
        break;
      }

      // Delay between publishes to avoid rate limiting
      await new Promise((resolve) => setTimeout(resolve, PUBLISH_DELAY_MS));
    }
  } catch (err) {
    logError(`[Auto-Scan] Scan cycle failed:`, err.message);
  }

  const containers = assessOnly ? containersForCounts(groupCounts) : [];
  if (!assessOnly) {
    await persistProgress();
    await recordAutoRun({
      updated: updatedReview,
      notUpdated: notUpdatedReview,
      stoppedForCutoff,
      append: appendRun,
    }, reviewPath).catch((err) => logError(`[Auto-Scan] Review summary was not saved: ${err.message}`));
  }

  log(
    assessOnly
      ? `[Auto-Scan] Plan: ${containers.join(", ") || "nothing to publish"} (${JSON.stringify(groupCounts)})`
      : `[Auto-Scan] Cycle complete: ${publishedCount} published, ${skippedCount} skipped, ${errorCount} errors${
          stoppedForCutoff ? " (cutoff)" : ""
        }${waitingCount ? `, ${waitingCount} still waiting` : ""}`,
  );

  if (reportEmail) {
    await reportFound(foundItems).catch((error) => logError(`[Email] New-audio note failed: ${error.message}`));
    await reportPublished(publishedItems).catch((error) => logError(`[Email] Publish note failed: ${error.message}`));
  }

  return {
    found: foundItems,
    published: publishedItems,
    stoppedForCutoff,
    waiting: waitingCount,
    containers,
    counts: groupCounts,
  };
};

export const startServerCron = () => {
  const enabled = process.env.AUTO_SCAN_ENABLED === "1";
  if (!enabled) {
    log("[Auto-Scan] Disabled (set AUTO_SCAN_ENABLED=1 to enable)");
    return;
  }

  const intervalMinutes = Number(process.env.AUTO_SCAN_INTERVAL_MINUTES) || 60;
  const intervalMs = intervalMinutes * 60 * 1000;

  log(`[Auto-Scan] Enabled — scanning every ${intervalMinutes} minutes`);
  log(`[Auto-Scan] Dropbox: ${process.env.AUTO_PUBLISH_DROPBOX !== "0" ? "ON" : "OFF"}`);
  log(`[Auto-Scan] Captivate: ${process.env.AUTO_PUBLISH_CAPTIVATE !== "0" ? "ON" : "OFF"}`);
  log(`[Auto-Scan] Dedup priority: Masjid Site > Live Masjid > MEGA`);

  // Run first scan after 30 seconds (let server fully initialize)
  setTimeout(() => {
    void runAutoScanCycle();
  }, 30_000);

  // Then run on interval
  setInterval(() => {
    void runAutoScanCycle();
  }, intervalMs);
};

// API endpoint for manual trigger — runs scan regardless of AUTO_SCAN_ENABLED
export const handleTriggerAutoScan = async (req, res) => {
  if (req.method !== "POST") return false;

  try {
    // Pass an override flag rather than mutating process.env (race condition safe)
    await runAutoScanCycle({ forceEnabled: true });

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
