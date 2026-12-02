import test from "node:test";
import assert from "node:assert/strict";
import {
  buildS4ObjectKey,
  normalizeS4Folder,
  s4FolderForPublish,
  sanitizeS4Prefix,
} from "./s4-runtime.js";

test("normalizeS4Folder strips slashes and whitespace", () => {
  assert.equal(normalizeS4Folder("/iHilal/"), "iHilal");
  assert.equal(normalizeS4Folder(" /Khatani "), "Khatani");
});

test("sanitizeS4Prefix rejects megas4 hostnames", () => {
  assert.equal(sanitizeS4Prefix(""), "");
  assert.equal(sanitizeS4Prefix("mip"), "mip");
  assert.equal(sanitizeS4Prefix("latest.s3.g.megas4.com"), "");
  assert.equal(sanitizeS4Prefix("https://s3.eu-luxembourg-2.megas4.com"), "");
});

test("buildS4ObjectKey mirrors Dropbox folders (empty S4_PREFIX)", () => {
  const prev = process.env.S4_PREFIX;
  process.env.S4_PREFIX = "";
  try {
    assert.equal(
      buildS4ObjectKey({ folder: "/iHilal", fileName: "30 November 2026 - Morning.mp3" }),
      "iHilal/30 November 2026 - Morning.mp3",
    );
    assert.equal(
      buildS4ObjectKey({ folder: "Khatani", fileName: "jumuah.mp3" }),
      "Khatani/jumuah.mp3",
    );
  } finally {
    if (prev === undefined) delete process.env.S4_PREFIX;
    else process.env.S4_PREFIX = prev;
  }
});

test("s4FolderForPublish prefers archiveFolder then brand defaults", () => {
  assert.equal(s4FolderForPublish({ archiveFolder: "/Khatani" }), "Khatani");
  assert.equal(s4FolderForPublish({ isKhatani: true, archiveFolder: "" }), "Khatani");
  assert.equal(s4FolderForPublish({ isKhatani: false, archiveFolder: "" }), "iHilal");
});
