import assert from "node:assert/strict";
import test from "node:test";
import { lectureStampMs, withinAutoPublishWindow } from "./publish-window.js";

const now = Date.parse("2026-11-20T12:00:00.000Z");

test("a lecture day is read from the title when recordedAt is missing", () => {
  const ms = lectureStampMs({ title: "18 November 2026 - Morning Discourses - Moulana A.S Khatani" });
  assert.equal(ms, Date.parse("2026-11-18T12:00:00.000Z"));
});

test("only lectures from about the last month are auto-published", () => {
  assert.equal(
    withinAutoPublishWindow({ title: "20 November 2026 - Jummuah - Moulana Ilyaas Desai" }, {}, now),
    true,
  );
  assert.equal(
    withinAutoPublishWindow({ title: "20 October 2026 - Jummuah - Moulana A.S Khatani" }, {}, now),
    true,
  );
  assert.equal(
    withinAutoPublishWindow({ title: "19 October 2026 - Jummuah - Moulana A.S Khatani" }, {}, now),
    false,
  );
  assert.equal(
    withinAutoPublishWindow({ title: "08 May 2026 - Jummuah - Moulana A.S Khatani" }, {}, now),
    false,
  );
});

test("a lecture with no readable day is not auto-published", () => {
  assert.equal(withinAutoPublishWindow({ title: "Blessings of Jumuah by ML A.S Khatani" }, {}, now), false);
});
