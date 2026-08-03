/**
 * Canonical MEGA folder share links.
 * Single source of truth for both the worker and the frontend config.
 */
export const MEGA_FOLDERS = [
  { section: "Morning", shareUrl: "https://mega.nz/folder/0w8DyCyT#nW5-_7b4jkEXXireUdWcKQ" },
  { section: "Jumuah", shareUrl: "https://mega.nz/folder/IgMihZDL#TwkEzJiz6yd-qxPyHn2jJg" },
  { section: "Shubguzari", shareUrl: "https://mega.nz/folder/Y4EHCD6B#NFTyCOtH0syyY1oISL7GGA" },
  { section: "Special", shareUrl: "https://mega.nz/folder/I0NHgajK#JHGoiVMW63egFSQ2i9uwzA" },
  { section: "Jalsa", shareUrl: "https://mega.nz/folder/dtlnGapY#Gd4EnWxoV3XTN32waoMp6w" },
];

export const MEGA_FOLDER_SHARE_URLS = MEGA_FOLDERS.map((item) => item.shareUrl);

