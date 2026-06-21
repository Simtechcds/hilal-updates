# MEGA Drive — audio source setup

MEGA is used as an **audio source** in this app: the dashboard scans shared MEGA folders to find new recordings. **Publishing** approved audio goes to **Dropbox** and **Captivate**, not back to MEGA.

## How MEGA fits in the pipeline

```
MEGA shared folders  →  Scan (Audio Sources)  →  Review  →  Publish  →  Dropbox / Captivate
```

Configured folder links live in `src/lib/audio-sources/config.ts` (`MEGA_FOLDER_LINKS`). Each section (Morning, Jumuah, Shubguzari, Special, Jalsa) has its own share URL.

## Local scanning

With `npm run dev`, the Vite middleware exposes `/api/scan-mega`, which runs the Node MEGA scanner (`worker/mega-scan-service.js`). The browser calls this API during **Scan now** — no MEGA password is stored in the frontend.

## Adding or updating folder links

1. In MEGA, open the folder → **Get link** → copy the share URL.
2. Edit `MEGA_FOLDER_LINKS` in `src/lib/audio-sources/config.ts` (or ask a developer to add a Settings field later).
3. Restart the dev server and run **Scan now** on the Audio Sources tab.

Example entry:

```ts
{ section: "Morning", shareUrl: "https://mega.nz/folder/xxxxx#yyyyy" },
```

## Filters in the UI

On the **New** sources tab, MEGA results support:

- **Section** tabs (Morning, Jumuah, etc.)
- **Items / Days / Weeks** lookback depending on section
- Special and Jalsa sections skip date lookback (infrequent content)

## Troubleshooting

| Issue | What to check |
|-------|----------------|
| MEGA card shows 0 items | Dev server running? Share link still valid? Check **Logs** tab after scan |
| Scan error in Notifications | Open browser console; verify `/api/scan-mega` responds |
| Duplicate vs new badges | **Existing** tab CSV/RSS scans mark already-published titles as duplicates |

## Not covered here

- **Dropbox publish credentials** — see `.env.example` and Settings → Cloud Drive
- **Captivate podcast** — see `.env.example` and Settings → Podcast Feed
- **Production hosting** — deploy a backend with `/api/scan-mega` or set `VITE_PUBLISH_API_BASE_URL`

For the full app overview, see [README.md](./README.md).
