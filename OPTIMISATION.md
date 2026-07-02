# Codebase Optimisation Log

Last updated: 02 July 2026 — all items resolved.

| Issue | Resolution |
|---|---|
| `URL.createObjectURL` memory leak | `ReviewCard.tsx` — `blobUrlRef` pattern |
| Dead `AudioPreviewDialog` | `AudioCard.tsx` — removed |
| Unused imports (various) | `Index.tsx`, `ReviewCard.tsx` |
| `formatCountdown` duplicated | → `formatCountdownMs()` in `automation-ui.ts` |
| `RecordActivityFn` type local in 4 files | → exported from `use-app-activity.ts` |
| `process.env` mutation race | `server-cron.js` |
| Temp file not cleaned on Dropbox failure | `local-publish-service.js` — `try/finally` |
| `CAPTIVATE_API_BASE_URL` hardcoded ×3 | → `shared.js` constant |
| `KHATANI_THUMB_MAP` recreated on every render | → module-level constant |
| `PUBLISH_DELAY_MS` magic number | → named constant |
| `dropbox-runtime.js` re-parsed `.env` on every read | → removed `reloadDropboxEnv()` |
| `formatPublishDate/Time` duplicated ×3 | → `format-utils.ts` |
| Category grid hardcoded | `PublishedContent.tsx` — derived from data |
| Dead `href="#"` links | `PublishedContent.tsx` — removed |
| `archiveData` stripped by `toPublishedRecord` | `local-publish-service.js` — preserved |
| `autoQueuedIdsRef` never reset | `use-queue-handlers.ts` — reset on new scan |
| `JobRow forceExpanded` not wired | `PublishedContent.tsx` — fixed |
| Recent Activity buttons unwired | `PublishedContent.tsx` — download + scroll |
| Khatani fileSize/bitRate missing from Sheets | `google-sheets-logger.js` — reads `archiveData` |
| No ErrorBoundary on queues | `DashboardQueues` wrapped in `Index.tsx` |
| `server-cron.js` imports `.ts` at runtime | → `.js` extensions |
| Khatani useEffect full `draft` in deps | `ReviewCard.tsx` — snapshot at call time |
| Redundant blob revoker effects | `ReviewCard.tsx` — removed (covered by `blobUrlRef`) |
| `onRetryPublish`/`retryingItemId` not threaded to JobRow | `PublishedContent.tsx` — wired; retry button added |
| Duplicate `/>` JSX error on JobRow | `PublishedContent.tsx` — fixed |
| Sources New tab showed published items until RSS rescan | `Index.tsx` — uses `r.provider` directly |
| `index.css` dead comment | removed |
| `DashboardView.tsx` 380+ lines | → `dashboard-view/` subfolder (4 components) |
| `MEGA_FOLDER_SHARE_URLS` duplicated | → `worker/mega-folder-urls.js` |
| No timestamps in worker logs | → `worker/worker-logger.js` |
| `handleRetryPublish` duplicated API call | → uses `sendPublishRequest` |
| Khatani Morning wrong thumbnail | `ReviewCard.tsx` — `resolveKhataniMatch()` + alias map |
| No thumbnail picker in Edit Metadata | `PendingMetadataDialog.tsx` — visual grid picker |
| No per-feed enable/disable in dual-feed | `ReviewMetadataPanel.tsx` — checkboxes in tab bar |
| Google Sheets topic naming wrong | `google-sheets-logger.js` — `buildSheetsTopic()` |
| Dash stripped from titles in auto-scan | `server-cron.js` — `buildMetadataFromItem` fixed |
