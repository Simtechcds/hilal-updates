import assert from "node:assert/strict";
import test from "node:test";
import { confirmPlanGroups } from "./publish-confirm.js";

const now = Date.parse("2026-11-17T21:30:00.000Z");
const plan = {
  planId: "tonight",
  at: "2026-11-17T21:00:30.000Z",
  containers: ["all"],
};

test("a container still inside its 15 minutes is left alone", () => {
  const decision = confirmPlanGroups({
    plan,
    now,
    statuses: {
      all: { planId: "tonight", pass: 3, startedAt: "2026-11-17T21:20:00.000Z", finishedAt: null, done: false },
    },
  });
  assert.deepEqual(decision, { retry: [], resend: [], running: ["all"] });
});

test("a finished container is sent again so a missed published email can go out", () => {
  const decision = confirmPlanGroups({
    plan,
    now,
    statuses: {
      all: { planId: "tonight", pass: 1, startedAt: "2026-11-17T21:00:40.000Z", finishedAt: "2026-11-17T21:04:00.000Z", done: true },
    },
    reviews: { all: { run: { notUpdated: [] } } },
  });
  assert.deepEqual(decision, { retry: [], resend: ["all"], running: [] });
});

test("a container that stopped with lectures waiting is started again", () => {
  const decision = confirmPlanGroups({
    plan: { ...plan, containers: ["main", "shubguzari"] },
    now,
    statuses: {
      main: { planId: "tonight", pass: 1, startedAt: "2026-11-17T21:00:40.000Z", finishedAt: "2026-11-17T21:08:00.000Z", done: true },
      shubguzari: { planId: "tonight", pass: 3, startedAt: "2026-11-17T21:00:40.000Z", finishedAt: "2026-11-17T21:09:00.000Z", done: true },
    },
    reviews: {
      main: { run: { notUpdated: [] } },
      shubguzari: { run: { notUpdated: [{ title: "After Asr", reason: "Still waiting. The next container will publish it." }] } },
    },
  });
  assert.deepEqual(decision, {
    retry: [{ group: "shubguzari", pass: 4 }],
    resend: ["main"],
    running: [],
  });
});

test("a publish stopped for the email is treated as still waiting", () => {
  const decision = confirmPlanGroups({
    plan,
    now,
    statuses: {
      all: { planId: "tonight", pass: 1, startedAt: "2026-11-17T21:00:40.000Z", finishedAt: "2026-11-17T21:08:00.000Z", done: true },
    },
    reviews: {
      all: {
        run: {
          notUpdated: [{ title: "After Asr", reason: "Stopped so the run can send its email" }],
        },
      },
    },
  });
  assert.deepEqual(decision, { retry: [{ group: "all", pass: 2 }], resend: [], running: [] });
});

test("a container that never wrote a result is started from the first pass", () => {
  const decision = confirmPlanGroups({ plan, now, statuses: {}, reviews: {} });
  assert.deepEqual(decision, { retry: [{ group: "all", pass: 1 }], resend: [], running: [] });
});

test("a container that died without finishing is started on the next pass", () => {
  const decision = confirmPlanGroups({
    plan,
    now,
    statuses: {
      all: { planId: "tonight", pass: 1, startedAt: "2026-11-17T21:00:40.000Z", finishedAt: null, done: false },
    },
  });
  assert.deepEqual(decision, { retry: [{ group: "all", pass: 2 }], resend: [], running: [] });
});

test("an old plan is not published again", () => {
  const decision = confirmPlanGroups({
    plan: { ...plan, at: "2026-11-17T18:00:00.000Z" },
    now,
    statuses: {},
  });
  assert.deepEqual(decision, { retry: [], resend: [], running: [] });
});
