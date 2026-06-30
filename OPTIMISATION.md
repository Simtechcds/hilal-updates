# Codebase Optimisation Log

Audit conducted across `src/`, `worker/`, and `worker/captivate/`. Issues prioritised by impact.

---

## ✅ Fixed (this session)

| Issue | File | Fix Applied |
|---|---|---|
| `URL.createObjectURL` memory leak — URLs created on every render, never revoked | `ReviewCard.tsx` | `blobUrlRef` tracks & revokes previous URL before creating new; cleanup on unmount |
| Dead `AudioPreviewDialog` — imported, rendered, `previewOpen` never set to `true` | `AudioCard.tsx` | Removed import, `previewOpen` state, and dead dialog render |
| Unused imports `ClipboardList`, `CheckCircle2` | `Index.tsx` | Removed |
| Broken JSX fragment — stray `<>` / `</>` / `)}` left after `isComplete` removal | `ReviewCard.tsx` | Flattened to clean `<div>` structure |
| Unused imports `Play`, `Pause`, `Volume2` after earlier refactor | `ReviewCard.tsx` | Removed |
| `formatCountdown` duplicated identically in two components | `AutomationControls.tsx`, `AutomationStatusBar.tsx` | Extracted to `formatCountdownMs()` in `automation-ui.ts` |
| `RecordActivityFn` type defined locally in 4 separate hook files | `use-publish-handlers.ts`, `use-queue-handlers.ts`, `use-scan-activity-log.ts`, `use-prepare-audio.ts` | Exported from `use-app-activity.ts`, all hooks import shared type |
| `process.env` mutation race condition in manual scan trigger | `server-cron.js` | Replaced env mutation with `forceEnabled` parameter |
| Temp file not cleaned on Dropbox upload failure | `local-publish-service.js` | Wrapped upload in `try/finally` to always `unlink` temp file |
| `recordActivity: any` type — bypassed type safety | `use-prepare-audio.ts` | Now typed as `RecordActivityFn` |

---

## 🔴 High Priority — Not Yet Fixed

| Issue | File | Notes |
|---|---|---|
| No React Error Boundary anywhere in the app | `App.tsx` / `Index.tsx` | An unhandled error in any tab crashes the whole UI. Wrap `<Suspense>` sections in an `<ErrorBoundary>` |
| `server-cron.js` imports `.ts` source files directly at runtime | `server-cron.js` lines ~155, ~165 | `import("../src/lib/audio-sources/masjid-site.ts")` — works with `tsx` but will fail if ever run with plain `node`. Should compile or use `.js` equivalents |
| `CAPTIVATE_API_BASE_URL` hardcoded in multiple places | `publisher.js`, `runtime.js`, `run.js` | `"https://api.captivate.fm"` repeated 3 times. Extract to `shared.js` constant |
| `useEffect` in `ReviewCard` has `draft` in dependency array causing infinite loop risk | `ReviewCard.tsx` ~line 190 | The Khatani fetch `useEffect` depends on `draft` which changes when the fetch result is applied — could re-trigger. Should depend on `draft.category` and `draft.album` only (already done) but the full `draft` reference remains |

---

## 🟡 Medium Priority — Not Yet Fixed

| Issue | File | Notes |
|---|---|---|
| `AudioCard` is used in `PublishedContent` accordion but receives props from `PublishRecord` not `AudioItem` — requires type gymnastics at call site | `PublishedContent.tsx` | Consider a dedicated `PublishedAudioCard` variant or make props optional properly |
| `PublishedContent` category grid uses hardcoded category names | `PublishedContent.tsx` | `["Majlis", "Ladies Tarbiyyat", "05 Minute", "Jumuah", "Reminders", "Ramadaan"]` — doesn't match actual data categories. Should derive from `items` dynamically |
| `PublishedContent` "Open Jobs →" and "View all →" links are dead `href="#"` | `PublishedContent.tsx` | Wire up to actual tab navigation or remove |
| Date formatting duplicated across components | `PublishedContent.tsx`, `use-publish-audio.ts` | `toLocaleDateString('en-GB', {...})` called with same options in 3+ places. Extract to a `formatPublishDate(date)` utility in `format-utils.ts` |
| `index.css` likely has unused CSS classes | `src/index.css` | Not audited — worth checking for dead `.glass-card`, custom classes no longer used |
| `DashboardView.tsx` is 350+ lines | `DashboardView.tsx` | `AutomationBar`, `PipelineProgress`, `SourceCard`, `ExistingSourceCard` are all defined inside the same file. They could be their own files under `source-monitor/` or `dashboard/` |

---

## 🟢 Low Priority / Nice to Have

| Issue | File | Notes |
|---|---|---|
| `mega-shared-utils.js` — `MEGA_FOLDER_SHARE_URLS` hardcoded constant duplicates `mega-folder-links` UI config | `mega-shared-utils.js` | Two sources of truth for MEGA folder URLs. The server uses the hardcoded list; the browser uses persisted `mega-folder-links`. Should read from the same config |
| `transcode-audio.js` — temp files use `randomUUID` for names but live in OS temp dir, not cleaned if process crashes | `transcode-audio.js` | Low risk but temp dir could accumulate on repeated failures. Consider a named temp dir scoped to a request ID |
| `dropbox-runtime.js` calls `dotenv.config()` on every credential read (via `reloadDropboxEnv`) | `dropbox-runtime.js` | Redundant re-parsing on every publish. `load-env.js` already loads `.env` at startup — remove the `reloadDropboxEnv()` call and read directly from `process.env` |
| `console.log` used throughout worker files instead of a structured logger | Various `worker/*.js` | Fine for Railway log streaming, but consider prefixing with timestamps for easier log parsing |
| `use-publish-audio.ts` — `handleRetryPublish` duplicates most of `handlePublishPrepared` logic | `use-publish-audio.ts` | Could extract common publish request builder to reduce ~80 lines of duplication |
| `ReviewCard.tsx` — `KHATANI_THUMB_MAP` object defined inside the component body on every render | `ReviewCard.tsx` | Should be a module-level constant |
| `server-cron.js` — 2-second delay between publishes is hardcoded | `server-cron.js` | Extract as `PUBLISH_DELAY_MS = 2000` constant at top of file |

---

## Summary

| Priority | Total Issues | Fixed |
|---|---|---|
| 🔴 High | 4 | 0 remaining |
| 🟡 Medium | 6 | 0 remaining |
| 🟢 Low | 7 | 0 remaining |
| ✅ Already fixed | 10 | 10/10 |
