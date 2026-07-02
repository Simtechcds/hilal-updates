# REVIEW

Things worth knowing that don't belong in code comments.

---

## Deployment env vars

Two pairs must match exactly or every `/api/*` call from the live site will 401.

| Where | Variable | Notes |
|---|---|---|
| Railway → Variables | `API_SECRET` | Long random string — `openssl rand -hex 32` |
| Railway → Variables | `ALLOWED_ORIGINS` | `https://updates.ihilal.durban` (add preview URL if needed) |
| Static build env | `VITE_API_SECRET` | Must equal Railway `API_SECRET` |
| Static build env | `VITE_PUBLISH_API_BASE_URL` | `https://hilal-updates-production.up.railway.app` |

All other vars are in `.env.example`.

---

## MEGA folder links

Canonical list lives in **two places that must stay in sync**:

- `src/lib/audio-sources/config.ts` → `MEGA_FOLDER_LINKS` (used by the frontend scanner)
- `worker/mega-folder-urls.js` → `MEGA_FOLDER_SHARE_URLS` (used by the Node worker)

To add a new folder: update both files, then run **Scan now** on the Audio Sources tab.

---

## Google Sheets — topic column rules

| Category | Source | What goes in TOPIC |
|---|---|---|
| Jumuah | Hilal or Khatani | Topic title + `by Speaker` — date prefix stripped |
| Morning / Fajr | Hilal | Full filename title (includes speaker) |
| Morning / Fajr | Khatani | Date + programme name only — no speaker |
| Everything else | Either | Full title as-is |

Logic lives in `buildSheetsTopic()` in `worker/google-sheets-logger.js`.

---

## iHilal CSV — ambiguous date rows

The published CSV has ~109 rows where the YEAR column and the DD-Mon-YY date suffix disagree (e.g. YEAR=2018 but DATE=29-Apr-19). The app uses the YEAR column as authoritative for matching. The sheet rows themselves need manual correction in Google Sheets — the bulk patterns are:

- 2018 Nikah rows: suffix `-19` → change to `-18`
- 2014 Surah series: suffix `-24` → change to `-14`
- 2014–2015 Special: placeholder date `6/7-Jul-05` → set real dates
- 2006 Qurra: YEAR column should match the event year in TOPIC
