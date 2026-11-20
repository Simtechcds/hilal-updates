import assert from "node:assert/strict";
import test from "node:test";
import { buildKhataniMetadata, mapHilalCategoryToKhatani, needsKhataniDual } from "./khatani-dual.js";

test("Khatani in the speaker or filename needs a dual publish", () => {
  assert.equal(needsKhataniDual("Moulana A.S Khatani", "Morning"), true);
  assert.equal(needsKhataniDual("", "19-November-2026-Morning-Discourses-Moulana-A.S-Khatani.mp3"), true);
  assert.equal(needsKhataniDual("Mufti Yusuf Desai", "Morning"), false);
});

test("Morning on Hilal maps to Fajr Advices on Khatani", () => {
  assert.equal(mapHilalCategoryToKhatani("Morning"), "Fajr Advices");
  assert.equal(mapHilalCategoryToKhatani("Jumuah"), "Jumuah");
  assert.equal(mapHilalCategoryToKhatani("Special"), "Special");
});

test("Khatani metadata keeps the title and uses the Khatani programme art", () => {
  const meta = buildKhataniMetadata({
    title: "19 November 2026 - Morning Discourses - Moulana A.S Khatani",
    speaker: "Moulana A.S Khatani",
    category: "Morning",
    album: "Morning",
  });
  assert.equal(meta.category, "Fajr Advices");
  assert.equal(meta.album, "Fajr Advices");
  assert.equal(meta.thumbnail, "/audio/khatani_webp/02katFajrAdvices.webp");
  assert.match(meta.title, /19 November 2026/);
});
