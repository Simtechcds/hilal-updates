"""
Hilal Updates auto-process container.

Wakes at 11:00 and 23:00 South African time, reads the dashboard interval,
and exits. The dashboard therefore offers every 12 or every 24 hours.
A copy of the dashboard schedule is kept on the volume and restored to
Railway after a Railway redeploy.
This container refreshes the saved MEGA list at most every 6 hours
(MEGA_REFRESHER=1), so once per wake, and copies it to Railway.
It uses the saved MEGA session from the volume. It does not receive or
store the MEGA email or password. Set MEGA_SESSION_PULL_SECRET to the same
value on Railway so this container can copy that session.
A due publish run counts unpublished lectures from about the last 31 days
only (no backdated backlog), then starts one upload container.
That container publishes, sends the published email, and exits — no parallel
containers and no follow-up spawn after the email.
At 23:30 SAST a short check sends the published email if it never went out,
and may start the single container once more if lectures are still waiting.
Modal kills a container at 20 minutes.

Deploy from the repo root, with Modal_C tokens in .env:

    modal deploy modal/hilal_auto.py
"""

from __future__ import annotations

import json
import os
import subprocess
from datetime import datetime, timezone
from pathlib import Path

import modal

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_API_BASE = "https://hilal-updates-production.up.railway.app"

WORKER_ENV_KEYS = (
    "MEGA_SESSION_PULL_SECRET",
    "CAPTIVATE_USER_ID",
    "CAPTIVATE_API_KEY",
    "CAPTIVATE_SHOW_ID_MAP",
    "DROPBOX_APP_KEY",
    "DROPBOX_API_KEY",
    "DROPBOX_APP_SECRET",
    "DROPBOX_REFRESH_TOKEN",
    "DROPBOX_UPLOAD_FOLDER_HILAL",
    "DROPBOX_UPLOAD_FOLDER_KHATANI",
    "DROPBOX_SHARE_URL",
    "DROPBOX_DNEXUS_APP_KEY",
    "DROPBOX_DNEXUS_APP_SECRET",
    "DROPBOX_DNEXUS_REFRESH_TOKEN",
    "DROPBOX_DNEXUS_UPLOAD_FOLDER",
    "MEGA_NE_ACCESS_KEY_ID",
    "MEGA_NE_SECRET_ACCESS_KEY",
    "S4_BUCKET_NAME",
    "S4_ENDPOINT",
    "S4_ENDPOINT_REF",
    "S4_PREFIX",
    "S4_UPLOAD_FOLDER_HILAL",
    "S4_UPLOAD_FOLDER_KHATANI",
    "AUTO_PUBLISH_DROPBOX",
    "AUTO_PUBLISH_CAPTIVATE",
    "GOOGLE_SHEET_ID",
    "GOOGLE_SHEET_TAB_GID",
    "GOOGLE_SERVICE_ACCOUNT_JSON",
    "API_SECRET",
    "HILAL_API_BASE_URL",
    "RESEND_API_KEY",
    "RESEND_FROM_EMAIL",
    "RESEND_FROM_NAME_UPDATES",
    "RESEND_FROM_NAME_SCAN",
    "RESEND_FROM_NAME_PUBLISH",
    "RESEND_TO_EMAIL1",
    "RESEND_TO_EMAIL2",
)


def _parse_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.exists():
        return values

    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def _worker_secret_payload() -> dict[str, str]:
    env = _parse_env_file(ROOT / ".env")
    if not env.get("DROPBOX_APP_KEY") and env.get("DROPBOX_API_KEY"):
        env["DROPBOX_APP_KEY"] = env["DROPBOX_API_KEY"]

    service_account_path = ROOT / env.get("GOOGLE_SERVICE_ACCOUNT_PATH", "config/google-service-account.json")
    if not env.get("GOOGLE_SERVICE_ACCOUNT_JSON") and service_account_path.exists():
        env["GOOGLE_SERVICE_ACCOUNT_JSON"] = service_account_path.read_text(encoding="utf-8")

    if not env.get("HILAL_API_BASE_URL"):
        env["HILAL_API_BASE_URL"] = DEFAULT_API_BASE

    payload = {key: env[key] for key in WORKER_ENV_KEYS if env.get(key)}
    missing = [key for key in ("CAPTIVATE_API_KEY", "DROPBOX_REFRESH_TOKEN", "HILAL_API_BASE_URL") if key not in payload]
    if missing:
        raise SystemExit(f"Missing worker settings for the Modal container: {', '.join(missing)}")
    return payload


image = (
    modal.Image.debian_slim(python_version="3.12")
    .apt_install("ca-certificates", "curl", "ffmpeg", "xz-utils")
    .run_commands(
        "curl -fsSL https://nodejs.org/dist/v22.21.0/node-v22.21.0-linux-x64.tar.xz | tar -xJ -C /usr/local --strip-components=1",
        "node --version",
    )
    .workdir("/app")
    .add_local_file(str(ROOT / "package.json"), "/app/package.json", copy=True)
    .add_local_file(str(ROOT / "package-lock.json"), "/app/package-lock.json", copy=True)
    .run_commands("npm ci")
    .run_commands("mkdir -p /opt && mv /app/node_modules /opt/node_modules")
    .add_local_dir(
        str(ROOT),
        remote_path="/app",
        copy=True,
        ignore=[
            "**/node_modules/**",
            "**/.git/**",
            "**/dist/**",
            "**/.env",
            "**/.env.*",
            "**/data/**",
            "**/config/google-service-account.json",
            "**/.modal/**",
        ],
    )
    .run_commands("ln -sfn /opt/node_modules /app/node_modules")
)

SECRET_NAME = "hilal-updates-worker"
app = modal.App("hilal-updates-auto")
data_volume = modal.Volume.from_name("hilal-updates-data", create_if_missing=True)


def _publish_worker_secret() -> None:
    """Upload worker credentials once, from the deploy machine. The container has no .env file."""
    if not (ROOT / ".env").exists():
        return

    payload = _worker_secret_payload()
    # Update in place. Deleting and recreating gives the secret a new ID, and the
    # deployed cron keeps the old ID, so every `modal run` would break the 11:00/23:00 runs.
    # update() only adds or changes keys; to drop a key, delete the secret by hand, then deploy.
    try:
        modal.Secret.objects.create(SECRET_NAME, payload)
    except Exception as error:
        if type(error).__name__ != "AlreadyExistsError" and "already exists" not in str(error).lower():
            raise
        modal.Secret.from_name(SECRET_NAME).update(payload)


_publish_worker_secret()
worker_secret = modal.Secret.from_name(SECRET_NAME)


def _run_worker(env: dict[str, str]) -> subprocess.CompletedProcess[bytes]:
    return subprocess.run(
        ["npx", "tsx", "--tsconfig", "tsconfig.worker.json", "worker/run-auto-scan.mjs"],
        cwd="/app",
        check=False,
        env=env,
    )


@app.function(
    image=image,
    timeout=20 * 60,
    cpu=1.0,
    memory=2048,
    secrets=[worker_secret],
    volumes={"/app/data": data_volume},
    max_containers=1,
)
def publish_batch(group: str = "all", pass_number: int = 1):
    """Publish tonight's lectures in one container, then exit after the email."""
    completed = _run_worker({
        **os.environ,
        "HILAL_RUN_NOW": "1",
        "HILAL_PUBLISH_GROUP": group,
        "HILAL_PASS": str(pass_number),
        "MEGA_REFRESHER": "0",
    })
    data_volume.commit()
    # Do not spawn a second container. Leftovers wait for 23:30 or the next night.
    if completed.returncode not in (0, 75):
        raise SystemExit(completed.returncode)


@app.function(
    image=image,
    schedule=modal.Cron("0 11,23 * * *", timezone="Africa/Johannesburg"),
    timeout=20 * 60,
    cpu=1.0,
    memory=2048,
    secrets=[worker_secret],
    volumes={"/app/data": data_volume},
    max_containers=1,
)
def auto_process(run_now: bool = False):
    """Count unpublished lectures, then start the upload containers.

    `modal run modal/hilal_auto.py::auto_process --run-now` skips the timer once.
    Pause and Auto-Process in the dashboard still apply.
    """
    plan_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    env = {**os.environ, "MEGA_REFRESHER": "1", "HILAL_MODE": "assess", "HILAL_PLAN_ID": plan_id}
    if run_now:
        env["HILAL_RUN_NOW"] = "1"
    completed = _run_worker(env)
    data_volume.commit()
    if completed.returncode != 0:
        raise SystemExit(completed.returncode)

    plan_path = Path("/app/data/publish-plan.json")
    if not plan_path.exists():
        return
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    if plan.get("planId") != plan_id:
        return
    handles = [
        publish_batch.spawn(group=str(group), pass_number=1)
        for group in plan.get("containers") or []
    ]
    # A hand run tears the app down when this function returns, so wait for uploads.
    # The 23:00 cron leaves the containers running on the deployed app.
    if run_now:
        for handle in handles:
            handle.get()


@app.function(
    image=image,
    schedule=modal.Cron("30 23 * * *", timezone="Africa/Johannesburg"),
    timeout=20 * 60,
    cpu=1.0,
    memory=2048,
    secrets=[worker_secret],
    volumes={"/app/data": data_volume},
    max_containers=1,
)
def confirm_publish():
    """23:30 SAST. Confirm the 23:00 publish, then start any container that did not finish."""
    confirm_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    completed = _run_worker({
        **os.environ,
        "HILAL_MODE": "confirm",
        "HILAL_CONFIRM_ID": confirm_id,
        "MEGA_REFRESHER": "0",
    })
    data_volume.commit()
    if completed.returncode != 0:
        raise SystemExit(completed.returncode)

    confirm_path = Path("/app/data/publish-confirm.json")
    if not confirm_path.exists():
        return
    decision = json.loads(confirm_path.read_text(encoding="utf-8"))
    if decision.get("confirmId") != confirm_id:
        return
    for item in decision.get("retry") or []:
        group = str(item.get("group") or "").strip()
        if not group:
            continue
        publish_batch.spawn(group=group, pass_number=int(item.get("pass") or 1))
