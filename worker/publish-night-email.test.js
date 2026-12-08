import assert from "node:assert/strict";
import test from "node:test";
import {
  allPlanContainersDone,
  nightPublishedFromReviews,
  shouldSendNightPublished,
} from "./publish-night-email.js";

test("the night list merges every container without duplicating titles", () => {
  const published = nightPublishedFromReviews({
    main: {
      run: {
        updated: [
          {
            title: "21 November 2026 - Morning",
            source: "Masjid Site · Khatani",
            category: "Morning",
            pubs: [
              { brand: "Hilal", thumb: "/tmp/hilal.webp" },
              { brand: "Khatani", thumb: "/tmp/khatani.webp" },
            ],
          },
          { title: "21 November 2026 - Morning", source: "MEGA" },
        ],
      },
    },
    shubguzari: {
      run: {
        updated: [
          { title: "20 November 2026 - After Asr", source: "MEGA · Shubguzari" },
          { title: "20 November 2026 - After Maghrib", source: "MEGA · Shubguzari" },
        ],
      },
    },
  });
  assert.deepEqual(
    published.map((row) => row.title),
    [
      "21 November 2026 - Morning",
      "20 November 2026 - After Asr",
      "20 November 2026 - After Maghrib",
    ],
  );
  assert.deepEqual(
    published[0].pubs.map((pub) => pub.brand),
    ["Hilal", "Khatani"],
  );
});

test("Hilal-only first still becomes dual when a later Khatani row arrives", () => {
  const published = nightPublishedFromReviews({
    all: {
      run: {
        updated: [
          {
            title: "01 December 2026 - Morning Discourses - Moulana A.S Khatani",
            source: "Masjid Site",
            category: "Morning",
            pubs: [{ brand: "Hilal", thumb: "/tmp/hilal.webp" }],
          },
          {
            title: "01 December 2026 - Morning Discourses - Moulana A.S Khatani",
            source: "Masjid Site · Khatani",
            category: "Morning",
            pubs: [
              { brand: "Hilal", thumb: "/tmp/hilal.webp" },
              { brand: "Khatani", thumb: "/tmp/khatani.webp" },
            ],
          },
        ],
      },
    },
  });
  assert.equal(published.length, 1);
  assert.deepEqual(
    published[0].pubs.map((pub) => pub.brand),
    ["Hilal", "Khatani"],
  );
});

test("the night email waits until every planned container finished", () => {
  const plan = { planId: "tonight", containers: ["main", "shubguzari"] };
  assert.equal(
    allPlanContainersDone({
      plan,
      statuses: {
        main: { planId: "tonight", done: true, finishedAt: "2026-11-21T21:10:00.000Z" },
        shubguzari: { planId: "tonight", done: false, finishedAt: "2026-11-21T21:08:00.000Z" },
      },
    }),
    false,
  );
  assert.equal(
    allPlanContainersDone({
      plan,
      statuses: {
        main: { planId: "tonight", done: true, finishedAt: "2026-11-21T21:10:00.000Z" },
        shubguzari: { planId: "tonight", done: true, finishedAt: "2026-11-21T21:20:00.000Z" },
      },
    }),
    true,
  );
});

test("a longer night list is mailed again after a partial send", () => {
  assert.equal(shouldSendNightPublished({ published: [{ title: "a" }, { title: "b" }], mailedCount: 2 }), false);
  assert.equal(shouldSendNightPublished({ published: [{ title: "a" }, { title: "b" }, { title: "c" }], mailedCount: 2 }), true);
  assert.equal(shouldSendNightPublished({ published: [], mailedCount: 0 }), false);
});
