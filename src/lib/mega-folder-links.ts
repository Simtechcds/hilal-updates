import { MEGA_FOLDER_LINKS } from "@/lib/audio-sources/config";
import { safeStorage, isBrowser } from "@/lib/safe-storage";

export type MegaFolderLink = {
  section: string;
  shareUrl: string;
};

export const MEGA_FOLDER_LINKS_STORAGE_KEY = "hilal-mega-folder-links";
export const MEGA_FOLDER_LINKS_VERSION_KEY = "hilal-mega-folder-links-version";

/** Bump when default share URLs change so browsers pick up verified links. */
export const MEGA_FOLDER_LINKS_VERSION = 8;

export const defaultMegaFolderLinks = (): MegaFolderLink[] =>
  MEGA_FOLDER_LINKS.map((folder) => ({ ...folder }));

const parseStoredMegaFolderLinks = (storedValue: string | null): MegaFolderLink[] => {
  if (!storedValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(storedValue) as MegaFolderLink[];
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (folder): folder is MegaFolderLink =>
        typeof folder?.section === "string" &&
        typeof folder?.shareUrl === "string" &&
        folder.section.trim().length > 0 &&
        folder.shareUrl.trim().length > 0,
    );
  } catch {
    return [];
  }
};

/** Keep user-edited URLs; apply shipped defaults only for new or missing sections. */
export const mergeMegaFolderLinks = (
  defaults: MegaFolderLink[],
  stored: MegaFolderLink[],
): MegaFolderLink[] => {
  const storedBySection = new Map(
    stored.map((folder) => [folder.section.trim(), folder.shareUrl.trim()]),
  );

  const merged = defaults.map((folder) => {
    const section = folder.section.trim();
    const userUrl = storedBySection.get(section);

    return {
      section: folder.section,
      shareUrl: userUrl ?? folder.shareUrl,
    };
  });

  const defaultSections = new Set(defaults.map((folder) => folder.section.trim()));
  for (const folder of stored) {
    const section = folder.section.trim();
    if (!defaultSections.has(section)) {
      merged.push({ section: folder.section, shareUrl: folder.shareUrl.trim() });
    }
  }

  return merged;
};

export const readMegaFolderLinks = (): MegaFolderLink[] => {
  if (!isBrowser()) {
    return defaultMegaFolderLinks();
  }

  try {
    const storedValue = safeStorage.get(MEGA_FOLDER_LINKS_STORAGE_KEY);
    const storedVersion = Number(safeStorage.get(MEGA_FOLDER_LINKS_VERSION_KEY) ?? 0);

    if (storedVersion < MEGA_FOLDER_LINKS_VERSION) {
      const defaults = defaultMegaFolderLinks();
      const merged = mergeMegaFolderLinks(defaults, parseStoredMegaFolderLinks(storedValue));
      persistMegaFolderLinks(merged);
      return merged;
    }

    const parsed = parseStoredMegaFolderLinks(storedValue);

    if (parsed.length === 0) {
      return defaultMegaFolderLinks();
    }

    return parsed;
  } catch {
    return defaultMegaFolderLinks();
  }
};

export const persistMegaFolderLinks = (links: MegaFolderLink[]) => {
  safeStorage.setJSON(MEGA_FOLDER_LINKS_STORAGE_KEY, links);
  safeStorage.set(MEGA_FOLDER_LINKS_VERSION_KEY, String(MEGA_FOLDER_LINKS_VERSION));
};
