import { safeStorage } from "./safe-storage";

const SPEAKER_MEMORY_KEY = "hilal_custom_speaker_memory";
const CATEGORY_MEMORY_KEY = "hilal_custom_category_memory";

export const getCustomSpeakerMemory = (): string[] => {
  return safeStorage.getJSON<string[]>(SPEAKER_MEMORY_KEY, []);
};

export const rememberCustomSpeaker = (speaker: string) => {
  if (!speaker || speaker.trim().length < 2) return;
  const clean = speaker.trim();
  const current = getCustomSpeakerMemory();
  const updated = [clean, ...current.filter((s) => s.toLowerCase() !== clean.toLowerCase())].slice(0, 10);
  safeStorage.setJSON(SPEAKER_MEMORY_KEY, updated);
};

export const getCustomCategoryMemory = (): string[] => {
  return safeStorage.getJSON<string[]>(CATEGORY_MEMORY_KEY, []);
};

export const rememberCustomCategory = (category: string) => {
  if (!category || category.trim().length < 2) return;
  const clean = category.trim();
  const current = getCustomCategoryMemory();
  const updated = [clean, ...current.filter((c) => c.toLowerCase() !== clean.toLowerCase())].slice(0, 10);
  safeStorage.setJSON(CATEGORY_MEMORY_KEY, updated);
};
