/**
 * Programme thumbs for the published email.
 * Dual Khatani lectures show Hilal + Khatani so the mail confirms both landed.
 */

import path from "node:path";
import { resolveFromRoot } from "./captivate/shared.js";
import { buildKhataniMetadata } from "./khatani-dual.js";

const HILAL_THUMBS = {
  jumuah: "01iHilalJumuah.webp",
  "morning program": "02iHilalMorning.webp",
  morning: "02iHilalMorning.webp",
  "special program": "03iHilalSpecial.webp",
  special: "03iHilalSpecial.webp",
  "nikah collection": "04iHilalNikah.webp",
  nikah: "04iHilalNikah.webp",
  shubguzari: "05iHilalShubguzari.webp",
  ramadaan: "06iHilalRamadaan.webp",
  ramadan: "06iHilalRamadaan.webp",
  taraweeh: "07iHilalTaraweeh.webp",
  "jalsa collection": "08iHilalJalsa.webp",
  jalsa: "08iHilalJalsa.webp",
  miscellaneous: "09iHilalMiscellaneous.webp",
  "after asr": "11iHilalAfterAsr.webp",
  "after maghrib": "12iHilalAfterMaghrib.webp",
  "hayatus sahaba": "13iHilalHayatus.webp",
  "hayaatus sahaba": "13iHilalHayatus.webp",
  "saturday morning": "14iHilalSaturdayMorn.webp",
};

const sortedHilalKeys = Object.keys(HILAL_THUMBS).sort((a, b) => b.length - a.length);

export const hilalThumbFile = (category = "") => {
  const key = String(category || "").trim().toLowerCase();
  for (const mapKey of sortedHilalKeys) {
    if (key === mapKey || key.includes(mapKey)) return HILAL_THUMBS[mapKey];
  }
  return "02iHilalMorning.webp";
};

const publicThumbPath = (relative) => resolveFromRoot("public", relative.replace(/^\//, ""));

/** Disk path for a Hilal programme thumb. */
export const hilalThumbDiskPath = (category) =>
  publicThumbPath(path.posix.join("audio/iHilal_webp", hilalThumbFile(category)));

/** Disk path for a Khatani programme thumb (`/audio/khatani_webp/...`). */
export const khataniThumbDiskPath = (thumbnailOrCategory) => {
  const raw = String(thumbnailOrCategory || "").trim();
  if (raw.startsWith("/audio/") || raw.startsWith("audio/")) {
    return publicThumbPath(raw.replace(/^\//, ""));
  }
  const meta = buildKhataniMetadata({ category: raw, album: raw });
  return publicThumbPath(String(meta.thumbnail || "/audio/khatani_webp/02katFajrAdvices.webp").replace(/^\//, ""));
};

/**
 * Destinations shown on the published email for one lecture.
 * @returns {{ brand: string, thumbPath: string }[]}
 */
export const publishedMailDestinations = ({
  hilalPublished = false,
  khataniPublished = false,
  hilalCategory = "",
  khataniThumbnail = "",
} = {}) => {
  const pubs = [];
  if (hilalPublished) {
    pubs.push({ brand: "Hilal", thumbPath: hilalThumbDiskPath(hilalCategory) });
  }
  if (khataniPublished) {
    pubs.push({ brand: "Khatani", thumbPath: khataniThumbDiskPath(khataniThumbnail || hilalCategory) });
  }
  return pubs;
};

/** Compact form stored on the run row / emailed item. */
export const serializeMailPubs = (pubs = []) =>
  (Array.isArray(pubs) ? pubs : [])
    .map((pub) => ({
      brand: String(pub?.brand || "").trim().slice(0, 40),
      thumb: String(pub?.thumbPath || pub?.thumb || "").trim().slice(0, 240),
    }))
    .filter((pub) => pub.brand);

const brandKey = (brand) => String(brand || "").trim().toLowerCase();

/** Merge brand chips; keep the richest thumb per brand (Hilal + Khatani together). */
export const mergeMailPubs = (...lists) => {
  const byBrand = new Map();
  for (const list of lists) {
    for (const pub of serializeMailPubs(list)) {
      const key = brandKey(pub.brand);
      if (!key) continue;
      const prev = byBrand.get(key);
      if (!prev || (pub.thumb && !prev.thumb)) byBrand.set(key, pub);
    }
  }
  const order = ["hilal", "khatani"];
  return [...byBrand.values()].sort((a, b) => {
    const ai = order.indexOf(brandKey(a.brand));
    const bi = order.indexOf(brandKey(b.brand));
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
  });
};

const sourceImpliesKhatani = (source = "") => /khatani/i.test(String(source || ""));

/**
 * Ensure dual lectures keep both Hilal + Khatani chips on the published email.
 * Rebuilds missing brands from source / category when a merge dropped one side.
 */
export const enrichPublishedMailItem = (item = {}) => {
  const title = String(item?.title || "").trim();
  if (!title) return null;
  const source = String(item?.source || "").trim();
  const category = String(item?.category || item?.hilalCategory || "").trim();
  const existing = serializeMailPubs(item?.pubs);
  const brands = new Set(existing.map((pub) => brandKey(pub.brand)));
  const wantsKhatani =
    Boolean(item?.khataniPublished) ||
    sourceImpliesKhatani(source) ||
    brands.has("khatani");
  const wantsHilal =
    item?.hilalPublished !== false &&
    (Boolean(item?.hilalPublished) || brands.has("hilal") || wantsKhatani || existing.length === 0);

  if (!wantsHilal && !wantsKhatani && !existing.length) {
    return {
      title,
      key: String(item?.key || title).trim(),
      source,
      ...(category ? { category } : {}),
    };
  }

  const rebuilt = serializeMailPubs(
    publishedMailDestinations({
      hilalPublished: wantsHilal || brands.has("hilal"),
      khataniPublished: wantsKhatani,
      hilalCategory: category || title,
      khataniThumbnail: item?.khataniThumbnail || category || title,
    }),
  );
  const pubs = mergeMailPubs(existing, rebuilt);
  return {
    title,
    key: String(item?.key || title).trim(),
    source,
    ...(category ? { category } : {}),
    ...(pubs.length ? { pubs } : {}),
  };
};

/** Prefer the row that already lists both destinations when titles collide. */
export const preferRicherPublishedRow = (current, incoming) => {
  if (!current) return enrichPublishedMailItem(incoming);
  if (!incoming) return enrichPublishedMailItem(current);
  const merged = enrichPublishedMailItem({
    ...current,
    ...incoming,
    source: incoming.source || current.source,
    category: incoming.category || current.category,
    pubs: mergeMailPubs(current.pubs, incoming.pubs),
    hilalPublished:
      Boolean(current.hilalPublished) ||
      Boolean(incoming.hilalPublished) ||
      mergeMailPubs(current.pubs, incoming.pubs).some((pub) => brandKey(pub.brand) === "hilal"),
    khataniPublished:
      Boolean(current.khataniPublished) ||
      Boolean(incoming.khataniPublished) ||
      sourceImpliesKhatani(incoming.source || current.source) ||
      mergeMailPubs(current.pubs, incoming.pubs).some((pub) => brandKey(pub.brand) === "khatani"),
  });
  return merged;
};
