import { isBrowser } from "@/lib/safe-storage";

export const SPEAKER_REGISTRY_EVENT = "hilal:speaker-registry-updated";

let cachedSpeakerRegistry: unknown[] | null = null;

export const getSpeakerRegistryCache = <T>() => cachedSpeakerRegistry as T[] | null;

export const setSpeakerRegistryCache = <T>(registry: T[] | null) => {
  cachedSpeakerRegistry = registry;
};

export const invalidateSpeakerRegistry = () => {
  cachedSpeakerRegistry = null;

  if (isBrowser()) {
    window.dispatchEvent(new CustomEvent(SPEAKER_REGISTRY_EVENT));
  }
};
