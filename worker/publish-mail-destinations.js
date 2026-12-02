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
