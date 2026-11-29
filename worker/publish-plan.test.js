import assert from "node:assert/strict";
import test from "node:test";
import { containersForCounts, itemInContainer, publishGroupOf } from "./publish-plan.js";

test("any night with work uses one container", () => {
  assert.deepEqual(containersForCounts({ morning: 2, shubguzari: 1, jumuah: 0, other: 0 }), ["all"]);
  assert.deepEqual(containersForCounts({ morning: 2, shubguzari: 1, jumuah: 1, other: 0 }), ["all"]);
  assert.deepEqual(containersForCounts({ morning: 6, shubguzari: 4, jumuah: 1, other: 1 }), ["all"]);
  assert.deepEqual(containersForCounts({ morning: 0, shubguzari: 0, jumuah: 11, other: 0 }), ["all"]);
});

test("an empty night starts nothing", () => {
  assert.deepEqual(containersForCounts({}), []);
});

test("programme names still classify for counts and reports", () => {
  assert.equal(publishGroupOf({ title: "06 November 2026 - After Asr Bayaan" }, { category: "After Asr" }), "shubguzari");
  assert.equal(publishGroupOf({ title: "06 November 2026 - Jummuah" }, { category: "Jumuah" }), "jumuah");
  assert.equal(publishGroupOf({ title: "09 November 2026 - Morning Discourses" }, { category: "Morning" }), "morning");
  assert.equal(itemInContainer("jumuah", "all"), true);
  assert.equal(itemInContainer("shubguzari", "all"), true);
});
