# iHilal Audio Dashboard

A private dashboard for **Musjid Al Hilal** to manage, tag, and publish audio recordings from Friday lectures, morning discourses, and special programmes.

---

## What it does

Audio is recorded and uploaded to various sources (MEGA Drive, the Masjid site, Mixlr, LiveMasjid). This dashboard watches those sources, finds new recordings, and walks them through a pipeline to publish them to the podcast feeds and cloud archive.

```
Sources (MEGA / Masjid Site / Mixlr / LiveMasjid)
  ↓  Scan
Pending  →  Tag & Review  →  Approve  →  Dropbox + Captivate Podcast
```

---

## The pipeline

### 1 · Sources
The **Sources** tab scans all configured audio sources and shows what's new, what's already published, and what needs review. Supports four sources: MEGA Drive folders, the Masjid website, Mixlr recordings, and LiveMasjid CDN.

### 2 · Pending
New items land here for tagging. Each card shows the title, duration, and source. You can send items to the Review queue manually, or let auto-process handle it.

### 3 · Review (Approve)
This is where you check and correct metadata before publishing — title, speaker, category, album, year, genre, and artwork. For **Khatani** items a dual-feed card appears automatically, letting you tag and publish to both the iHilal feed and the Khatani feed in one step.

Each card has:
- Metadata view with edit button
- Audio player (plays the prepared or source file)
- Thumbnail picker — visual grid of all available artwork
- Per-feed on/off toggles (Hilal / Khatani) so you can publish to one or both
- Process → Publish buttons

### 4 · Published
A job table showing every published item with status, timestamps, category breakdown, and recent activity. Failed jobs have a retry button.

---

## Automation

The **Automation** tab (and the status bar at the top) controls three toggles:

| Toggle | What it does |
|---|---|
| **Scan interval** | Auto-scan sources every N minutes (or off for manual) |
| **Auto-process** | After each scan, new items move to Review automatically |
| **Auto-approve** | Items in Review publish automatically (requires Auto-process on) |

The server-side cron (`worker/server-cron.js`) runs the same scan → publish loop independently of the browser, using `AUTO_SCAN_ENABLED=1` on Railway.

---

## Dual feed (Khatani)

When the speaker is detected as Khatani, the Review card splits into two tabs — **Hilal Feed** and **Khatani Feed** — each with its own metadata and artwork. Both can be processed and published in one click, or you can uncheck either feed to skip it.

---

## Publishing destinations

| Destination | What it does |
|---|---|
| **Dropbox** | Archives the tagged MP3 to the configured folder (`/iHilal` or `/Khatani`) |
| **Captivate** | Publishes the episode to the correct podcast feed based on category |
| **Google Sheets** | Logs every publish with title, date, feed, file size, bitrate, episode link |

---

## Tabs at a glance

| Tab | Purpose |
|---|---|
| Dashboard | Overview — pipeline counts, automation status, source scan summary |
| Sources | Browse new / existing audio by source |
| Pending | Items waiting to be tagged |
| Review | Items ready to approve and publish |
| Published | Published job history with retry/delete |
| Automation | Configure scan interval and auto modes |
| Logs | Full activity log |
| Notifications | Alerts for publish failures and errors |
| Settings | Cloud Drive and Podcast feed configuration |

---

## Running locally

```bash
# Install dependencies
npm install

# Copy env file and fill in credentials
cp .env.example .env

# Start Vite frontend + Express API worker together
npm run dev
```

The dev server starts on `http://localhost:8080`. The API worker runs on port `3000` and is proxied automatically by Vite.

---

## Deploying

- **Frontend** — build with `npm run build` and host the `dist/` folder as a static site (e.g. Cloudflare Pages, Lovable, or your own server at `updates.ihilal.durban`).
- **Backend** — deploy `worker/server.mjs` to Railway. Set `SERVE_STATIC=0` if the frontend is hosted separately.

See `REVIEW.md` for the env var pairs that must match between Railway and the static build.

---

## Key config files

| File | Purpose |
|---|---|
| `.env` | Local credentials (never committed) |
| `config/captivate-publishing.json` | iHilal Captivate feeds and routing rules |
| `config/khatani-publishing.json` | Khatani Captivate feeds |
| `src/lib/audio-sources/config.ts` | MEGA folder share URLs and source settings |
| `worker/mega-folder-urls.js` | Same MEGA URLs for the Node worker (keep in sync) |
| `public/audio/khatani_json.json` | Khatani category → album mapping |

---

## Tech stack

React 18 · TypeScript · Vite · Tailwind CSS · shadcn/ui · Express · ffmpeg · megajs · Captivate API · Dropbox API · Google Sheets API
