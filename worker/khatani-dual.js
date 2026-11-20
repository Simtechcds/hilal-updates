/**
 * Same rule as the Review card: when the speaker or filename says Khatani,
 * publish once to Hilal and once to the Khatani Dropbox folder and Captivate shows.
 */

const HILAL_TO_KHATANI_CATEGORY = {
  morning: "Fajr Advices",
  "morning program": "Fajr Advices",
  fajr: "Fajr Advices",
  "fajr advices": "Fajr Advices",
  jumuah: "Jumuah",
  jummah: "Jumuah",
  jummuah: "Jumuah",
  special: "Special",
  "special program": "Special",
  ramadaan: "Ramadaan",
  ramadan: "Ramadaan",
  ijtima: "Ijtima",
  exclusive: "Exclusive",
  shubguzari: "Fajr Advices",
  "after asr": "Fajr Advices",
  "after maghrib": "Fajr Advices",
  "hayatus sahaba": "Fajr Advices",
  "saturday morning": "Fajr Advices",
};

const KHATANI_THUMBNAILS = {
  Jumuah: "/audio/khatani_webp/01katJumuah.webp",
  "Fajr Advices": "/audio/khatani_webp/02katFajrAdvices.webp",
  Ramadaan: "/audio/khatani_webp/03katRamadaan.webp",
  Special: "/audio/khatani_webp/04katSpecial.webp",
  Ijtima: "/audio/khatani_webp/05katIjtima.webp",
  Exclusive: "/audio/khatani_webp/06katExclusive.webp",
};

/** True when the lecture belongs on the Khatani path as well as Hilal. */
export const needsKhataniDual = (...parts) =>
  /khatani/i.test(parts.map((part) => String(part || "")).join(" "));

export const mapHilalCategoryToKhatani = (category = "", album = "", title = "") => {
  const catKey = String(category || "").trim().toLowerCase();
  const albKey = String(album || "").trim().toLowerCase();
  const titleKey = String(title || "").trim().toLowerCase();
  if (HILAL_TO_KHATANI_CATEGORY[catKey]) return HILAL_TO_KHATANI_CATEGORY[catKey];
  if (HILAL_TO_KHATANI_CATEGORY[albKey]) return HILAL_TO_KHATANI_CATEGORY[albKey];
  for (const [mapKey, khataniCat] of Object.entries(HILAL_TO_KHATANI_CATEGORY)) {
    if (catKey.includes(mapKey) || albKey.includes(mapKey)) return khataniCat;
  }
  if (/special|eid|laylatul|milad|moulood|mawlid|isra|miraaj|miraj|muharram|ashura/.test(titleKey)) {
    return "Special";
  }
  if (/jumuah|jummah|jummuah/.test(`${catKey} ${albKey} ${titleKey}`)) return "Jumuah";
  return "Fajr Advices";
};

/** Captivate + Dropbox metadata for the Khatani half of a dual publish. */
export const buildKhataniMetadata = (hilalMetadata = {}) => {
  const category = mapHilalCategoryToKhatani(
    hilalMetadata.category,
    hilalMetadata.album,
    hilalMetadata.title,
  );
  return {
    ...hilalMetadata,
    speaker: String(hilalMetadata.speaker || "Moulana A.S Khatani").trim() || "Moulana A.S Khatani",
    category,
    album: category,
    genre: hilalMetadata.genre || "Lecture",
    thumbnail: KHATANI_THUMBNAILS[category] || KHATANI_THUMBNAILS.Jumuah,
  };
};
