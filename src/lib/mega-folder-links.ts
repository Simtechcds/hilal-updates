import { MEGA_FOLDER_LINKS } from "@/lib/audio-sources/config";

export type MegaFolderLink = {
  section: string;
  shareUrl: string;
};

export const MEGA_FOLDER_LINKS_STORAGE_KEY = "hilal-mega-folder-links";
export const MEGA_FOLDER_LINKS_VERSION_KEY = "hilal-mega-folder-links-version";

/** Bump when default share URLs change so browsers pick up verified links. */
export const MEGA_FOLDER_LINKS_VERSION = 6;

export const defaultMegaFolderLinks = (): MegaFolderLink[] =>
  MEGA_FOLDER_LINKS.map((folder) => ({ ...folder }));

export const readMegaFolderLinks = (): MegaFolderLink[] => {
  if (typeof window === "undefined") {
    return defaultMegaFolderLinks();
  }

  try {
    const storedVersion = Number(window.localStorage.getItem(MEGA_FOLDER_LINKS_VERSION_KEY) ?? 0);

    if (storedVersion < MEGA_FOLDER_LINKS_VERSION) {
      const defaults = defaultMegaFolderLinks();
      persistMegaFolderLinks(defaults);
      window.localStorage.setItem(
        MEGA_FOLDER_LINKS_VERSION_KEY,
        String(MEGA_FOLDER_LINKS_VERSION),
      );
      return defaults;
    }

    const storedValue = window.localStorage.getItem(MEGA_FOLDER_LINKS_STORAGE_KEY);

    if (!storedValue) {
      return defaultMegaFolderLinks();
    }

    const parsed = JSON.parse(storedValue) as MegaFolderLink[];

    if (!Array.isArray(parsed) || parsed.length === 0) {
      return defaultMegaFolderLinks();
    }

    return parsed.filter(
      (folder): folder is MegaFolderLink =>
        typeof folder?.section === "string" &&
        typeof folder?.shareUrl === "string" &&
        folder.section.trim().length > 0,
    );
  } catch {
    return defaultMegaFolderLinks();
  }
};

export const persistMegaFolderLinks = (links: MegaFolderLink[]) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(MEGA_FOLDER_LINKS_STORAGE_KEY, JSON.stringify(links));
  window.localStorage.setItem(MEGA_FOLDER_LINKS_VERSION_KEY, String(MEGA_FOLDER_LINKS_VERSION));
};
