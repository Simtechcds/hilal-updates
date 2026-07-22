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
  shubguzri: "05iHilalShubguzari.webp",
  ramadaan: "06iHilalRamadaan.webp",
  ramadan: "06iHilalRamadaan.webp",
  taraweeh: "07iHilalTaraweeh.webp",
  "jalsa collection": "08iHilalJalsa.webp",
  jalsa: "08iHilalJalsa.webp",
  miscellaneous: "09iHilalMiscellaneous.webp",
  // Shubguzari sub-programmes (must be checked before generic shubguzari via exact/longer keys)
  "after asr": "11iHilalAfterAsr.webp",
  "after asar": "11iHilalAfterAsr.webp",
  "shubguzari after asar": "11iHilalAfterAsr.webp",
  "shubguzari after asr": "11iHilalAfterAsr.webp",
  "after maghrib": "12iHilalAfterMaghrib.webp",
  "shubguzari after maghrib": "12iHilalAfterMaghrib.webp",
  "hayatus sahaba": "13iHilalHayatus.webp",
  "hayaatus sahaba": "13iHilalHayatus.webp",
  "shubguzari hayaatus sahaba": "13iHilalHayatus.webp",
  "shubguzari hayatus sahaba": "13iHilalHayatus.webp",
  "saturday morning": "14iHilalSaturdayMorn.webp",
  "shubguzari saturday": "14iHilalSaturdayMorn.webp",
};

export const resolveCategoryThumbnailPath = (value) => {
  if (!value || typeof value !== "string") {
    return "/audio/iHilal_webp/09iHilalMiscellaneous.webp";
  }

  const normalized = value.toLowerCase().trim();

  if (CATEGORY_THUMBNAIL_MAP[normalized]) {
    return `/audio/iHilal_webp/${CATEGORY_THUMBNAIL_MAP[normalized]}`;
  }

  // Prefer longer keys first so "saturday morning" wins over "morning",
  // and "after asr" / sub-programmes win over bare "shubguzari".
  const keysByLength = Object.keys(CATEGORY_THUMBNAIL_MAP).sort((a, b) => b.length - a.length);
  for (const key of keysByLength) {
    if (normalized.includes(key)) {
      return `/audio/iHilal_webp/${CATEGORY_THUMBNAIL_MAP[key]}`;
    }
  }

  return "/audio/iHilal_webp/09iHilalMiscellaneous.webp";
};
