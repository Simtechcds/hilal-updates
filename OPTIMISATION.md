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
| No React Error Boundary on Review/Pending queues | `DashboardQueues` wrapped in `<ErrorBoundary>` in `Index.tsx` |
| `server-cron.js` imports `.ts` files directly at runtime | → changed to `.js` extensions (tsx resolves both) |
| `useEffect` Khatani fetch has full `draft` in dep array — infinite loop risk | `ReviewCard.tsx` → snapshot draft fields at effect call time; only `isKhatani`, `draft.category`, `draft.album` in deps |
| Two redundant `useEffect` blob revokers created new ObjectURLs to revoke them | `ReviewCard.tsx` → removed (covered by `blobUrlRef` in `playableAudioUrl`) |
| `JobRow` `onRetryPublish` / `retryingItemId` accepted in type but never threaded to component | `PublishedContent.tsx` → wired through; retry button added for failed rows |
| Duplicate `/>` JSX syntax error on `JobRow` render | `PublishedContent.tsx` → fixed |
| Sources New tab still shows published items until RSS rescan | `Index.tsx` → `queuedSourceItemIds` now uses `r.provider` directly instead of guessing from destination; includes all statuses not just `published` |
| `index.css` dead comment placeholder | `src/index.css` → removed empty `/* Animated gradient background */` comment block |
| `DashboardView.tsx` 380+ lines with 4 embedded sub-components | → `AutomationBar`, `PipelineProgress`, `SourceCard`, `ExistingSourceCard` extracted to `dashboard-view/` subfolder |
| `MEGA_FOLDER_SHARE_URLS` in `mega-shared-utils.js` duplicates `MEGA_FOLDER_LINKS` in `config.ts` | → extracted to `worker/mega-folder-urls.js`; `mega-shared-utils.js` imports and re-exports from there |
| No timestamps in worker `console.log` | → `worker/worker-logger.js` created with `log`/`logWarn`/`logError`; `server-cron.js` migrated |
| `handleRetryPublish` duplicates `handlePublishPrepared` API call logic | `use-publish-audio.ts` → refactored to use `sendPublishRequest` helper |
| `MEGA_DRIVE_SHARE_URL` redundant with `MEGA_FOLDER_LINKS[0]` | `config.ts` → already uses `MEGA_FOLDER_LINKS[0].shareUrl` |
| `dashboard-sources.ts` hardcoded placeholder values | No action needed — all values sourced from `config.ts` constants; note was about `DashboardView.tsx` which is now refactored |

---

## Summary

| Priority | Total | Pending |
|---|---|---|
| 🔴 High | 3 | 0 |
| 🟡 Medium | 4 | 0 |
| 🟢 Low | 6 | 0 |
| ✅ Fixed | 37 | — |
