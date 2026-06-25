## Security re-scan result

Ran `security--run_security_scan` just now: **no security issues found**. All four target findings (`unauthed_api_routes`, `ssrf_proxy_audio`, `raw_error_messages`, `creds_in_localstorage`) are resolved and no new findings appeared.

## Site link/map review

```text
Browser
   │  VITE_PUBLISH_API_BASE_URL  +  Authorization: Bearer VITE_API_SECRET
   ▼
Railway worker  (server.mjs → api-auth.mjs → api-routes.mjs)
   │  ALLOWED_ORIGINS check, API_SECRET check, SSRF allowlist
   ▼
External: Captivate · Dropbox · MEGA · Masjid site · LiveMasjid · Mixlr
```

### What's wired correctly in code
- **Frontend auth header** — `src/lib/api-client.ts` injects `Authorization: Bearer ${VITE_API_SECRET}` on every `apiFetch`, and `appendApiAccessToken` adds `?access_token=…` for media URLs (used by audio proxy where headers aren't possible). Matches what `worker/api-auth.mjs` accepts.
- **Base URL routing** — `getApiUrl` prepends `VITE_PUBLISH_API_BASE_URL` when set, falls back to same-origin `/api/*` for local dev (Vite middleware via `worker/api-plugin.mjs`).
- **CORS** — `worker/server.mjs` reads `ALLOWED_ORIGINS` and reflects only matching origins; preflight handled.
- **Health probe** — `railway.toml` healthcheck hits `/api/health`, which `api-auth.mjs` whitelists (won't 401 once `API_SECRET` is set).
- **SSRF allowlist** — `worker/proxy-audio-policy.mjs` covers every host the app actually uses (mega, livemasjid, mixlr, alhilal.co.za, dropbox, captivate, jwplatform, soundcloud, archive.org) and blocks RFC1918 + cloud metadata.
- **No creds in localStorage** — `CloudDriveConfig` is now only `provider / shareUrl / archiveFolder`. Dropbox creds live solely in Railway env.

### Env vars you still need to set yourself

| Where | Variable | Value |
|---|---|---|
| Railway → Variables | `API_SECRET` | long random string (e.g. `openssl rand -hex 32`) |
| Railway → Variables | `ALLOWED_ORIGINS` | `https://updates.ihilal.durban,https://hilal-updates.lovable.app` (preview origin optional for debugging) |
| Static-host build env (updates.ihilal.durban) | `VITE_API_SECRET` | **same value as Railway `API_SECRET`** |
| Static-host build env | `VITE_PUBLISH_API_BASE_URL` | `https://hilal-updates-production.up.railway.app` |
| Local `.env.local` (only if testing auth locally) | `API_SECRET` + `VITE_API_SECRET` | same matched pair |

If `API_SECRET` is set on Railway but `VITE_API_SECRET` is missing from the static build, every `/api/*` call from the live site will 401. They must be set and rebuilt together.

### Recommended next step
Once you've set those two pairs and rebuilt/redeployed, I can run a Playwright smoke check against the live site to confirm `/api/scan-*` calls return 200 with auth and 401 without. Say the word and I'll switch to build mode for that verification — no code changes involved.
