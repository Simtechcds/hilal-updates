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
  const calls = { scan: 0, login: 0, account: 0 };
  return {
    calls,
    scanFolder: async ({ shareUrl }) => {
      calls.scan += 1;
      const fileId = shareUrl === FOLDERS[0].shareUrl ? "f1" : "f2";
      return {
        status: "success",
        items: [{ id: `mega_${fileId}`, title: "Undecrypted MEGA audio (2026-10-02)", needsRepair: true, megaFileId: fileId, megaShareUrl: shareUrl, audioUrl: `https://mega.nz/file/AAA,${fileId}#sharekey` }],
      };
    },
    login: async () => {
      calls.login += 1;
      return {};
    },
    listAccountFolder: async ({ shareUrl }) => {
      calls.account += 1;
      return {
        status: "success",
        items: shareUrl === FOLDERS[0].shareUrl
          ? [{ id: "mega_f1", title: "02-October-2026-Morning-Discourses-Moulana-Test.mp3", megaFileId: "f1", audioUrl: "https://mega.nz/file/AAA,f1#accountkey" }]
          : [],
      };
    },
  };
};

test("a list refreshed under 6 hours ago does not contact MEGA", async () => {
  const filePath = await tempManifest({ refreshedAt: new Date(NOW - 2 * HOUR).toISOString(), items: [] });
  const fake = counter();
  const result = await refreshMegaManifest({ now: NOW, filePath, folders: FOLDERS, delayMs: 0, ...fake });
  assert.equal(result.refreshed, false);
  assert.deepEqual(fake.calls, { scan: 0, login: 0, account: 0 });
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
  const nothingFound = async () => null;
  await refreshMegaManifest({ now: NOW, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, ...fake, listAccountFolder: nothingFound });
  assert.equal(fake.calls.login, 1);

  await refreshMegaManifest({ now: NOW + REFRESH_INTERVAL_MS + 1, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, ...fake, listAccountFolder: nothingFound });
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
  assert.equal(fake.calls.account, FOLDERS.length);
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

  const again = await refreshMegaManifest({ now: NOW + REFRESH_INTERVAL_MS + 1, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, ...fake });
  assert.equal(fake.calls.login, 1);
  assert.equal(fake.calls.scan, 4);
  const morning = again.manifest.items.find((item) => item.megaFileId === "f1");
  assert.equal(morning.title, "02-October-2026-Morning-Discourses-Moulana-Test.mp3");
  assert.equal(morning.audioUrl, "https://mega.nz/file/AAA,f1#accountkey");
});

test("an undisclosed file gets the session's link, not the share link with the wrong key", async () => {
  const filePath = await tempManifest();
  const fake = counter();
  const result = await refreshMegaManifest({ now: NOW, filePath, folders: FOLDERS, delayMs: 0, loginConfigured: true, ...fake });
  const morning = result.manifest.items.find((item) => item.megaFileId === "f1");
  assert.equal(morning.audioUrl, "https://mega.nz/file/AAA,f1#accountkey");
  assert.equal(morning.via, "session");
  assert.equal(result.manifest.names.f1.audioUrl, "https://mega.nz/file/AAA,f1#accountkey");
});

test("a file the share link reads in full is left as it is", async () => {
  const filePath = await tempManifest();
  const readableItem = { id: "mega_f1", title: "01-October-2026-Morning.mp3", megaFileId: "f1", audioUrl: "https://mega.nz/file/AAA,f1#sharekey" };
  const result = await refreshMegaManifest({
    now: NOW,
    filePath,
    folders: FOLDERS,
    delayMs: 0,
    loginConfigured: true,
    login: async () => ({}),
    scanFolder: async ({ shareUrl }) =>
      shareUrl === FOLDERS[0].shareUrl
        ? { status: "success", items: [readableItem] }
        : { status: "error", message: "MEGA scan failed: Attributes could not be decrypted with provided key.", items: [] },
    listAccountFolder: async ({ shareUrl }) => ({
      status: "success",
      items: shareUrl === FOLDERS[0].shareUrl
        ? [{ ...readableItem, audioUrl: "https://mega.nz/file/AAA,f1#accountkey" }]
        : [],
    }),
  });
  const morning = result.manifest.items.find((item) => item.megaFileId === "f1");
  assert.equal(morning.audioUrl, "https://mega.nz/file/AAA,f1#sharekey");
  assert.equal(result.manifest.names.f1, undefined);
});

test("a folder whose share link no longer opens is listed through the session and kept", async () => {
  const filePath = await tempManifest();
  const jumuahFile = { id: "mega_j1", title: "09 October 2026 - Jummuah - Moulana Test.mp3", megaFileId: "j1", audioUrl: "https://mega.nz/file/BBB,j1#accountkey" };
  const options = {
    folders: FOLDERS,
    delayMs: 0,
    filePath,
    scanFolder: async ({ shareUrl }) =>
      shareUrl === FOLDERS[1].shareUrl
        ? { status: "error", message: "MEGA scan failed: Attributes could not be decrypted with provided key.", items: [] }
        : { status: "success", items: [] },
  };
  const first = await refreshMegaManifest({
    ...options,
    now: NOW,
    loginConfigured: true,
    login: async () => ({}),
    listAccountFolder: async ({ shareUrl }) => ({ status: "success", items: shareUrl === FOLDERS[1].shareUrl ? [jumuahFile] : [] }),
  });
  assert.equal(first.manifest.folders.Jumuah.status, "success");
  assert.equal(first.manifest.folders.Jumuah.via, "session");
  assert.equal(first.manifest.lastError, null);
  assert.equal(first.manifest.items.find((item) => item.megaFileId === "j1")?.section, "Jumuah");

  const withoutSession = await refreshMegaManifest({ ...options, now: NOW + REFRESH_INTERVAL_MS + 1, loginConfigured: false });
  assert.equal(withoutSession.manifest.items.find((item) => item.megaFileId === "j1")?.audioUrl, jumuahFile.audioUrl);
});
