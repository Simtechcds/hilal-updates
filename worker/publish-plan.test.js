import assert from "node:assert/strict";
import test from "node:test";
import { containersForCounts, itemInContainer, publishGroupOf } from "./publish-plan.js";

test("three files stay in one container", () => {
  assert.deepEqual(containersForCounts({ morning: 2, shubguzari: 1, jumuah: 0, other: 0 }), ["all"]);
});

test("more than three files splits Shubguzari from the rest", () => {
  assert.deepEqual(containersForCounts({ morning: 2, shubguzari: 1, jumuah: 1, other: 0 }), ["main", "shubguzari"]);
  assert.deepEqual(containersForCounts({ morning: 3, shubguzari: 2, jumuah: 1, other: 0 }), ["main", "shubguzari"]);
});

test("more than ten files gives only the programmes that have work their own container", () => {
  assert.deepEqual(
    containersForCounts({ morning: 6, shubguzari: 4, jumuah: 1, other: 1 }),
    ["morning", "shubguzari", "jumuah"],
  );
  assert.deepEqual(containersForCounts({ morning: 0, shubguzari: 0, jumuah: 11, other: 0 }), ["jumuah"]);
});

test("an empty night starts nothing", () => {
  assert.deepEqual(containersForCounts({}), []);
});

test("programme names land in the container that publishes them", () => {
  assert.equal(publishGroupOf({ title: "06 November 2026 - After Asr Bayaan" }, { category: "After Asr" }), "shubguzari");
  assert.equal(publishGroupOf({ title: "06 November 2026 - Jummuah" }, { category: "Jumuah" }), "jumuah");
  assert.equal(publishGroupOf({ title: "09 November 2026 - Morning Discourses" }, { category: "Morning" }), "morning");
  assert.equal(itemInContainer("morning", "main"), true);
  assert.equal(itemInContainer("shubguzari", "main"), false);
  assert.equal(itemInContainer("other", "morning"), true);
  assert.equal(itemInContainer("jumuah", "all"), true);
});
