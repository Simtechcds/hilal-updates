/** Keep in sync with src/lib/constants.ts CATEGORY_THUMBNAIL_MAP */
const CATEGORY_THUMBNAIL_MAP = {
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
};

export const resolveCategoryThumbnailPath = (value) => {
  if (!value || typeof value !== "string") {
    return "/audio/iHilal_webp/09iHilalMiscellaneous.webp";
  }

  const normalized = value.toLowerCase().trim();

  if (CATEGORY_THUMBNAIL_MAP[normalized]) {
    return `/audio/iHilal_webp/${CATEGORY_THUMBNAIL_MAP[normalized]}`;
  }

  for (const [key, file] of Object.entries(CATEGORY_THUMBNAIL_MAP)) {
    if (normalized.includes(key)) {
      return `/audio/iHilal_webp/${file}`;
    }
  }

  return "/audio/iHilal_webp/09iHilalMiscellaneous.webp";
};
