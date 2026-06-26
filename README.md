# Masjid Al Hilal Audio Manager (iHilal Updates)

Admin dashboard for scanning audio sources, queuing recordings, reviewing metadata, and publishing to **Dropbox** (cloud archive) and **Captivate** (podcast feed).

## Quick start

```sh
git clone git@github.com:Simtechcds/hilal-updates.git
cd hilal-updates
npm install
cp .env.example .env.local   # add Dropbox + Captivate credentials
npm run dev
```

Open [http://localhost:8080](http://localhost:8080).

## Workflow

```
Scan sources → Send to review → (Needs metadata if incomplete) → Review → Approve & Publish / Download → Published
```

| Tab | Purpose |
|-----|---------|
| **Dashboard** | Queue counts, automation status, scan summary |
| **Audio Sources** | Scan Masjid Site, MEGA, Mixlr, Live Masjid; queue new audio |
| **Needs Metadata** | Fix title, speaker, category before review |
| **Review** | Preview, edit tags, publish or download tagged MP3 |
| **Published** | History, retries, delete records |
| **Automation** | Scan interval, auto-process, auto-approve |
| **Logs / Notifications** | Activity feed and alerts |

## Local development requirements

Publishing and server-side scans only work when the **Vite dev server** is running (`npm run dev`). It exposes API routes such as:

- `/api/local-publish` — upload to Dropbox + Captivate
- `/api/embed-metadata` — tag MP3 for local download (Review tab)
- `/api/scan-mega`, `/api/scan-masjid-site`, `/api/scan-live-masjid` — source scans
- `/api/publish-runtime`, `/api/test-dropbox-credentials`

Copy `.env.example` to `.env.local` and fill in:

```env
DROPBOX_ACCESS_TOKEN=
DROPBOX_UPLOAD_FOLDER_HILAL=/iHilal
DROPBOX_SHARE_URL=
CAPTIVATE_USER_ID=
CAPTIVATE_API_KEY=
CAPTIVATE_SHOW_ID_MAP={}
```

Without `.env.local`, scans may still run (with browser/snapshot limits) but **Approve & Publish** will fail.

## Hosted / production deployment

### Split hosting (recommended)

1. **Railway** — deploy this repo as an API service:
   - Set Railway variables from `.env.example` (Dropbox, Captivate, MEGA, etc.)
   - `SERVE_STATIC=0` (API only)
   - `ALLOWED_ORIGINS=https://updates.ihilal.durban,http://localhost:8080`
   - Start command: `npm start` (runs `worker/server.mjs` on `PORT`)
   - Health check: `GET /api/health`

2. **Static frontend** — build and deploy `dist/` to [updates.ihilal.durban](https://updates.ihilal.durban):
   ```sh
   cp .env.production.example .env.production
   # Edit .env.production — set VITE_PUBLISH_API_BASE_URL to your Railway URL
   npm run build:site
   ```
   Deploy the `dist/` folder to your static host.

   If scans fail with `Unexpected token '<', "<!doctype "... is not valid JSON`, the site was built **without** `VITE_PUBLISH_API_BASE_URL` — rebuild with the Railway URL set.

3. **Local dev** — unchanged: `npm run dev` serves UI + `/api/*` on port 8080 (no `VITE_PUBLISH_API_BASE_URL` needed).

### API security (Railway / public deploy)

Set a shared secret on Railway and in the frontend build:

```env
API_SECRET=<long-random-string>
VITE_API_SECRET=<same-value>
```

- Railway enforces `Authorization: Bearer` on all `/api/*` routes except `/api/health`.
- Audio proxy URLs also accept `?access_token=` for `<audio src>` playback.
- `/api/proxy-audio` only fetches allowlisted audio hosts (blocks SSRF to internal networks).
- API errors return generic messages; details are logged server-side only.
- Dropbox/Captivate/MEGA credentials stay in Railway env — not in browser `localStorage`.

When `API_SECRET` is unset, local development works without auth headers (not for production).

### Single Railway service (UI + API)

Set `SERVE_STATIC=1` (default), run `npm run build` in the Railway build step, then `npm start` serves both `dist/` and `/api/*`.

## Source vs publish destinations

| Service | Role |
|---------|------|
| **MEGA** | *Source* — shared folders scanned for new audio (`MEGA-SETUP-GUIDE.md`) |
| **Dropbox** | *Publish destination* — cloud archive after approval |
| **Captivate** | *Publish destination* — podcast feed |

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Dev server on port 8080 with API middleware |
| `npm start` | Production API server (Railway) — `worker/server.mjs` |
| `npm run build` | Production build |
| `npm run build:site` | Static site build for custom domain (uses `.env.production`) |
| `npm run preview` | Preview production build |
| `npm run lint` | ESLint |
| `npm run publish:captivate` | CLI Captivate worker |

### Dev-only scripts (`scripts/dev/`)

One-off analysis utilities (not used in production):

| Script | Purpose |
|--------|---------|
| `analyze-csv.mjs` | Inspect published CSV structure |
| `probe-mega-dates.mjs` | Probe MEGA folder date patterns |
| `list-ambiguous-dates.mjs` | List ambiguous date tokens from scans |

`scripts/reset-workspace.mjs` clears local workspace data from the CLI.

## Stack

Vite, React 18, TypeScript, Tailwind CSS, shadcn/ui (trimmed set), Sonner toasts.
