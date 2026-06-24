import { useEffect, useState } from "react";
import {
  getSpeakerRegistry,
  SPEAKER_REGISTRY_EVENT,
  type SpeakerRegistryEntry,
} from "@/lib/speaker-xtract";

export const useSpeakerRegistry = (): SpeakerRegistryEntry[] => {
  const [registry, setRegistry] = useState<SpeakerRegistryEntry[]>(() => getSpeakerRegistry());

  useEffect(() => {
    const refresh = () => setRegistry(getSpeakerRegistry());
    window.addEventListener(SPEAKER_REGISTRY_EVENT, refresh);
    return () => window.removeEventListener(SPEAKER_REGISTRY_EVENT, refresh);
  }, []);

  return registry;
};
