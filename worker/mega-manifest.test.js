import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { megaRefreshDue, readMegaManifest, refreshMegaManifest, REFRESH_INTERVAL_MS } from "./mega-manifest.js";

const HOUR = 60 * 60 * 1000;
const NOW = Date.parse("2026-10-03T12:00:00Z");
const FOLDERS = [
  { section: "Morning", shareUrl: "https://mega.nz/folder/AAA#key1" },
  { section: "Jumuah", shareUrl: "https://mega.nz/folder/BBB#key2" },
];

const tempManifest = async (contents) => {
  const dir = await mkdtemp(path.join(os.tmpdir(), "mega-manifest-"));
  const filePath = path.join(dir, "mega-manifest.json");
  if (contents) await writeFile(filePath, JSON.stringify(contents));
  return filePath;
};

const counter = () => {
  const calls = { scan: 0, login: 0, enrich: 0 };
  return {
    calls,
    scanFolder: async ({ shareUrl }) => {
      calls.scan += 1;
      return {
        status: "success",
        items: [{ id: `mega_${shareUrl.slice(-4)}`, title: "Undecrypted MEGA audio (2026-10-02)", needsRepair: true, megaFileId: "f1", megaShareUrl: shareUrl }],
      };
    },
    login: async () => {
      calls.login += 1;
      return {};
    },
    enrich: async (items) => {
      calls.enrich += 1;
      return { items: items.map((item) => ({ ...item, title: "02-October-2026-Morning-Discourses-Moulana-Test.mp3", needsRepair: false })) };
    },
  };
};

test("a list refreshed under 6 hours ago does not contact MEGA", async () => {
  const filePath = await tempManifest({ refreshedAt: new Date(NOW - 2 * HOUR).toISOString(), items: [] });
  const fake = counter();
  const result = await refreshMegaManifest({ now: NOW, filePath, folders: FOLDERS, delayMs: 0, ...fake });
  assert.equal(result.refreshed, false);
  assert.deepEqual(fake.calls, { scan: 0, login: 0, enrich: 0 });
  assert.equal(megaRefreshDue({ refreshedAt: new Date(NOW - REFRESH_INTERVAL_MS).toISOString() }, NOW).due, true);
});

test("a paused list does not contact MEGA until the pause ends", async () => {
  const filePath = await tempManifest({ blockedUntil: new Date(NOW + HOUR).toISOString(), items: [] });
  const fake = counter();
  const result = await refreshMegaManifest({ now: NOW, filePath, folders: FOLDERS, delayMs: 0, ...fake });
  assert.equal(result.refreshed, false);
  assert.equal(fake.calls.scan, 0);
});

test("a rate-limit error stops at once, keeps the old files and pauses for 6 hours", async () => {
  const oldItem = { id: "old", title: "01-October-2026-Morning.mp3", megaShareUrl: FOLDERS[0].shareUrl, section: "Morning" };
  const filePath = await tempManifest({ refreshedAt: new Date(NOW - 7 * HOUR).toISOString(), items: [oldItem] });
  let scans = 0;
  const result = await refreshMegaManifest({
    now: NOW,
    filePath,
    folders: FOLDERS,
    delayMs: 0,
    scanFolder: async () => {
      scans += 1;
      return { status: "error", message: "MEGA scan failed: ERATELIMIT (-4)", items: [] };
    },
  });
  assert.equal(scans, 1);
  assert.equal(result.manifest.blockedUntil, new Date(NOW + 6 * HOUR).toISOString());
  assert.deepEqual(result.manifest.items, [oldItem]);
});

test("a failed login waits 6 hours, then 12, before trying again", async () => {
  const filePath = await tempManifest();
  const fake = counter();
  let logins = 0;
  const failingLogin = async () => {
    logins += 1;
    throw new Error("ENOENT (-9): Wrong password?");
  };
  const first = await refreshMegaManifest({ now: NOW, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, scanFolder: fake.scanFolder, login: failingLogin });
  assert.equal(first.refreshed, true);
  assert.equal(first.manifest.loginBlockedUntil, new Date(NOW + 6 * HOUR).toISOString());

  const sixHoursLater = NOW + REFRESH_INTERVAL_MS + 1;
  const second = await refreshMegaManifest({ now: sixHoursLater, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, scanFolder: fake.scanFolder, login: failingLogin });
  assert.equal(logins, 2);
  assert.equal(second.manifest.loginBlockedUntil, new Date(sixHoursLater + 12 * HOUR).toISOString());

  const twelveHoursLater = sixHoursLater + REFRESH_INTERVAL_MS + 1;
  const third = await refreshMegaManifest({ now: twelveHoursLater, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, scanFolder: fake.scanFolder, login: failingLogin });
  assert.equal(third.refreshed, true);
  assert.equal(logins, 2);
});

test("files a login could not name do not trigger another login", async () => {
  const filePath = await tempManifest();
  const fake = counter();
  const unnamedEnrich = async (items) => ({ items });
  await refreshMegaManifest({ now: NOW, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, ...fake, enrich: unnamedEnrich });
  assert.equal(fake.calls.login, 1);

  await refreshMegaManifest({ now: NOW + REFRESH_INTERVAL_MS + 1, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, ...fake, enrich: unnamedEnrich });
  assert.equal(fake.calls.login, 1);
});

test("a fresh session names files an earlier login left hidden", async () => {
  const filePath = await tempManifest({
    refreshedAt: new Date(NOW - 7 * HOUR).toISOString(),
    unnamedAfterLogin: ["f1"],
    items: [],
  });
  const fake = counter();
  await refreshMegaManifest({
    now: NOW,
    filePath,
    folders: FOLDERS,
    delayMs: 0,
    loginConfigured: true,
    retryUnnamed: true,
    ...fake,
  });
  assert.equal(fake.calls.login, 1);
  assert.equal(fake.calls.enrich, 1);
});

test("a missing saved session does not log in", async () => {
  const filePath = await tempManifest();
  let logins = 0;
  const result = await refreshMegaManifest({
    now: NOW,
    filePath,
    folders: FOLDERS,
    delayMs: 0,
    loginConfigured: false,
    login: async () => {
      logins += 1;
      return {};
    },
    scanFolder: async ({ shareUrl }) => ({
      status: "success",
      items: [{ id: "mega_new", title: "Undecrypted MEGA audio", needsRepair: true, megaFileId: "new-file", megaShareUrl: shareUrl }],
    }),
  });
  assert.equal(result.refreshed, true);
  assert.equal(logins, 0);
});

test("a decoded filename is saved and reused without logging in again", async () => {
  const filePath = await tempManifest();
  const fake = counter();
  await refreshMegaManifest({ now: NOW, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, ...fake });
  assert.equal(fake.calls.login, 1);

  const saved = await readMegaManifest(filePath);
  assert.equal(saved.names.f1.title, "02-October-2026-Morning-Discourses-Moulana-Test.mp3");
  assert.equal(saved.items[0].needsRepair, false);

  await refreshMegaManifest({ now: NOW + REFRESH_INTERVAL_MS + 1, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, ...fake });
  assert.equal(fake.calls.login, 1);
  assert.equal(fake.calls.scan, 4);
});
