/**
 * Canonical MEGA folder share URLs.
 * Single source of truth for both the worker (mega-shared-utils.js)
 * and the frontend config (src/lib/audio-sources/config.ts).
 *
 * The frontend reads MEGA_FOLDER_LINKS from config.ts (TypeScript),
 * which mirrors this list. When adding/removing folders, update both.
 */
export const MEGA_FOLDER_SHARE_URLS = [
  "https://mega.nz/folder/0w8DyCyT#nW5-_7b4jkEXXireUdWcKQ",
  "https://mega.nz/folder/IgMihZDL#TwkEzJiz6yd-qxPyHn2jJg",
  "https://mega.nz/folder/Y4EHCD6B#NFTyCOtH0syyY1oISL7GGA",
  "https://mega.nz/folder/I0NHgajK#JHGoiVMW63egFSQ2i9uwzA",
  "https://mega.nz/folder/dtlnGapY#Gd4EnWxoV3XTN32waoMp6w",
];
