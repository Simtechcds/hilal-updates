/** Read-only mirror of config/captivate-publishing.json feed URLs (display in Settings). */
export type CaptivateProgrammeFeed = {
  label: string;
  url: string;
};

export const CAPTIVATE_PROGRAMME_FEEDS: CaptivateProgrammeFeed[] = [
  { label: "Jumuah", url: "https://feeds.captivate.fm/jumuah/" },
  { label: "Morning Program", url: "https://feeds.captivate.fm/morning-program/" },
  { label: "Special Program", url: "https://feeds.captivate.fm/special-program/" },
  { label: "Nikah Collection", url: "https://feeds.captivate.fm/nikah-collection/" },
  { label: "Taraweeh", url: "https://feeds.captivate.fm/taraweeh/" },
  { label: "Jalsa Collection", url: "https://feeds.captivate.fm/h-jalsa-collection/" },
  { label: "Miscellaneous", url: "https://feeds.captivate.fm/miscellaneous/" },
  { label: "Ramadaan 2026", url: "https://feeds.captivate.fm/ramadaan-2026/" },
  { label: "Ramadaan 2025", url: "https://feeds.captivate.fm/ramadaan-2025/" },
  { label: "Ramadaan 2024", url: "https://feeds.captivate.fm/ramadaan-2024/" },
  { label: "Ramadaan 2023", url: "https://feeds.captivate.fm/ramadaan-2023/" },
  { label: "Ramadaan 2022", url: "https://feeds.captivate.fm/ramadaan-2022/" },
  { label: "Ramadaan 2021", url: "https://feeds.captivate.fm/ramadaan-2021/" },
  { label: "Ramadaan 2020", url: "https://feeds.captivate.fm/ramadaan-2020/" },
  { label: "Ramadaan 2019", url: "https://feeds.captivate.fm/ramadaan-2019/" },
  { label: "Shubguzari After Asar", url: "https://feeds.captivate.fm/shubguzari-after-asr/" },
  { label: "Shubguzari After Maghrib", url: "https://feeds.captivate.fm/shubguzari-after/" },
  { label: "Shubguzari Hayaatus Sahaba", url: "https://feeds.captivate.fm/shubguzari-hayaatus/" },
  { label: "Shubguzari Saturday", url: "https://feeds.captivate.fm/shubguzari-saturday/" },
];

export const CAPTIVATE_PROGRAMME_FEED_COUNT = CAPTIVATE_PROGRAMME_FEEDS.length;
