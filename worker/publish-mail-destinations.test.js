import assert from "node:assert/strict";
import test from "node:test";
import {
  enrichPublishedMailItem,
  hilalThumbFile,
  preferRicherPublishedRow,
  publishedMailDestinations,
  serializeMailPubs,
} from "./publish-mail-destinations.js";

test("morning maps to the Hilal morning thumb", () => {
  assert.equal(hilalThumbFile("Morning"), "02iHilalMorning.webp");
});

test("a dual publish lists Hilal and Khatani with thumbs", () => {
  const pubs = publishedMailDestinations({
    hilalPublished: true,
    khataniPublished: true,
    hilalCategory: "Morning",
    khataniThumbnail: "/audio/khatani_webp/02katFajrAdvices.webp",
  });
  assert.equal(pubs.length, 2);
  assert.equal(pubs[0].brand, "Hilal");
  assert.equal(pubs[1].brand, "Khatani");
  assert.match(pubs[0].thumbPath.replace(/\\/g, "/"), /iHilal_webp\/02iHilalMorning\.webp$/);
  assert.match(pubs[1].thumbPath.replace(/\\/g, "/"), /khatani_webp\/02katFajrAdvices\.webp$/);
  assert.deepEqual(serializeMailPubs(pubs).map((pub) => pub.brand), ["Hilal", "Khatani"]);
});

test("Hilal-only publish does not invent a Khatani chip", () => {
  const pubs = publishedMailDestinations({
    hilalPublished: true,
    khataniPublished: false,
    hilalCategory: "Jumuah",
  });
  assert.deepEqual(pubs.map((pub) => pub.brand), ["Hilal"]);
});

test("source · Khatani restores both chips when pubs were dropped", () => {
  const item = enrichPublishedMailItem({
    title: "01 December 2026 - Morning Discourses - Moulana A.S Khatani",
    source: "Masjid Site · Fajr · Khatani",
    category: "Morning",
    pubs: [{ brand: "Hilal", thumb: "" }],
  });
  assert.deepEqual(
    item.pubs.map((pub) => pub.brand),
    ["Hilal", "Khatani"],
  );
  assert.match(item.pubs[1].thumb.replace(/\\/g, "/"), /khatani_webp/);
});

test("a later dual row upgrades a Hilal-only night row", () => {
  const richer = preferRicherPublishedRow(
    {
      title: "01 December 2026 - Morning Discourses - Moulana A.S Khatani",
      source: "Masjid Site",
      pubs: [{ brand: "Hilal", thumb: "/tmp/hilal.webp" }],
    },
    {
      title: "01 December 2026 - Morning Discourses - Moulana A.S Khatani",
      source: "Masjid Site · Khatani",
      pubs: [
        { brand: "Hilal", thumb: "/tmp/hilal.webp" },
        { brand: "Khatani", thumb: "/tmp/khatani.webp" },
      ],
    },
  );
  assert.deepEqual(
    richer.pubs.map((pub) => pub.brand),
    ["Hilal", "Khatani"],
  );
});
