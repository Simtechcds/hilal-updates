# Codebase Optimisation Log

Last updated: 02 July 2026

---

## ✅ Fixed

| Issue | File |
|---|---|
| `URL.createObjectURL` memory leak | `ReviewCard.tsx` |
| Dead `AudioPreviewDialog` — never openable | `AudioCard.tsx` |
| Unused imports `ClipboardList`, `CheckCircle2` | `Index.tsx` |
| Broken JSX fragment after `isComplete` removal | `ReviewCard.tsx` |
| Unused imports `Play`, `Pause`, `Volume2`, `useCallback` | `ReviewCard.tsx` |
| `formatCountdown` duplicated in two components | → extracted `formatCountdownMs()` to `automation-ui.ts` |
| `RecordActivityFn` type defined locally in 4 hook files | → exported from `use-app-activity.ts` |
| `process.env` mutation race condition in manual scan trigger | `server-cron.js` |
| Temp file not cleaned on Dropbox upload failure | `local-publish-service.js` — `try/finally` |
| `recordActivity: any` type | `use-prepare-audio.ts` → typed as `RecordActivityFn` |
| `CAPTIVATE_API_BASE_URL` hardcoded in 3 places | → extracted to `shared.js` constant |
| `KHATANI_THUMB_MAP` recreated inside component on every render | `ReviewCard.tsx` → module-level constant |
| `PUBLISH_DELAY_MS` hardcoded `2000` | `server-cron.js` → named constant |
| `dropbox-runtime.js` re-parsed `.env` on every credential read | → removed `reloadDropboxEnv()` |
| `formatPublishDate` / `formatPublishTime` duplicated in 3+ places | → extracted to `format-utils.ts` |
| Category grid hardcoded category names | `PublishedContent.tsx` → derived from `items` dynamically |
| Dead `href="#"` links ("Open Jobs →", "View all →") | `PublishedContent.tsx` → removed |
| `archiveData` stripped by `toPublishedRecord` | `local-publish-service.js` → added to return |
| `autoQueuedIdsRef` never reset — blocked re-queuing after removal | `use-queue-handlers.ts` → reset on new scan |
| `JobRow` `forceExpanded` not wired from Recent Activity | `PublishedContent.tsx` → properly passed |
| Recent Activity Download/Arrow buttons unwired | `PublishedContent.tsx` → download + scroll+expand |
| Khatani missing fileSize/bitRate in Google Sheets | `google-sheets-logger.js` → reads `archiveData` directly |

---

## 🔴 High Priority — Pending

| Issue | File | Notes |
|---|---|---|
| No React Error Boundary | `App.tsx` / `Index.tsx` | Unhandled error in any tab crashes the whole UI. Wrap `<Suspense>` blocks in `<ErrorBoundary>` |
| `server-cron.js` imports `.ts` files directly at runtime | `server-cron.js` ~line 155 | `import("../src/lib/audio-sources/masjid-site.ts")` — works with `tsx` but would break with plain `node` |
| `useEffect` Khatani fetch has full `draft` in dep array | `ReviewCard.tsx` | Could cause re-trigger loop if draft changes while fetch is in-flight. Consider `useRef` for stable values |

---

## 🟡 Medium Priority — Pending

| Issue | File | Notes |
|---|---|---|
| `AudioCard` used in `PublishedContent` but props are from `PublishRecord` not `AudioItem` | `PublishedContent.tsx` | Type mismatch at call site — consider `PublishedAudioCard` variant |
| Sources New tab shows published items until RSS rescan | `source-scan-snapshot.ts` | Published items should be excluded from New count immediately. Check `publishedItems` titles against scan items |
| `index.css` — potential dead CSS classes | `src/index.css` | Not audited. Worth checking for unused `.glass-card` variants |
| `DashboardView.tsx` is 350+ lines with 4 sub-components | `DashboardView.tsx` | `AutomationBar`, `PipelineProgress`, `SourceCard`, `ExistingSourceCard` could be separate files |

---

## 🟢 Low Priority / Nice to Have

| Issue | File | Notes |
|---|---|---|
| `MEGA_FOLDER_SHARE_URLS` in `mega-shared-utils.js` duplicates `MEGA_FOLDER_LINKS` in `config.ts` | `mega-shared-utils.js` | Two sources of truth for MEGA URLs — should read from one place |
| `transcode-audio.js` temp files not cleaned on process crash | `transcode-audio.js` | Low risk; temp dir can accumulate on repeated failures |
| `console.log` throughout worker files — no timestamps | Various `worker/*.js` | Fine for Railway; consider adding `[timestamp]` prefix for easier log parsing |
| `handleRetryPublish` duplicates most of `handlePublishPrepared` | `use-publish-audio.ts` | ~80 lines of duplicated logic; extract shared request builder |
| `MEGA_DRIVE_SHARE_URL` duplicates first entry in `MEGA_FOLDER_LINKS` | `config.ts` | Use `MEGA_FOLDER_LINKS[0].shareUrl` instead |
| `dashboard-sources.ts` has hardcoded `lastSync: "1 hour ago"` and `newFiles: 5` | `dashboard-sources.ts` | Stale placeholder values |

---

## Summary

| Priority | Total | Pending |
|---|---|---|
| 🔴 High | 3 | 3 |
| 🟡 Medium | 4 | 4 |
| 🟢 Low | 6 | 6 |
| ✅ Fixed | 21 | — |
