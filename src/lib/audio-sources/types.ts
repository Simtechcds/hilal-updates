import type { Source, SourceProvider } from "@/types/dashboard";

export interface LiveMasjidSourceConfig {
  name: string;
  slug: string;
  recordingsUrl: string;
  cdnBaseUrl: string;
  scanIntervalMinutes: number;
}

export interface LiveMasjidRecording {
  recordedAt: string;
  size: string;
  duration: string;
  audioUrl: string;
  dedupeKey: string;
}

export interface LiveMasjidScanResult {
  items: LiveMasjidRecording[];
  stoppedOnKnownItem: boolean;
}

export interface MasjidSitePageConfig {
  label: string;
  slug: string;
  pattern: "{year}{slug}.html" | "{year}_{slug}.html";
}

export interface MasjidSiteSourceConfig {
  name: string;
  baseUrl: string;
  year: number;
  pages: MasjidSitePageConfig[];
}

export type ExistingAudioMatchReason =
  | "episode-id"
  | "date-speaker"
  | "date-category-name"
  | "date-size"
  | "date-duration"
  | "date-only"
  | "name"
  | "pipeline";

export interface SourceScanItem {
  id: string;
  title: string;
  recordedAt?: string;
  size?: string;
  duration?: string;
  audioUrl?: string;
  section?: string;
  state?: "new" | "duplicate";
  matchReason?: ExistingAudioMatchReason;
  /** MEGA share scan: file name missing on shared link (undisclosed). */
  needsRepair?: boolean;
  megaShareUrl?: string;
  megaFileId?: string;
  megaTimestamp?: number;
}

export interface SourceScanSummary {
  sourceName: string;
  provider: NonNullable<Source["provider"]>;
  scanUrl: string;
  scannedAt: string;
  transport: "live" | "snapshot";
  status: "success" | "empty" | "error";
  message: string;
  items: SourceScanItem[];
  /** Partial errors from individual folder scans — items still loaded from other folders. */
  partialErrors?: string[];
}

export interface ScanSourceOptions {
  fetcher?: SourceFetcher;
}

export interface ScanLiveMasjidSourceOptions extends ScanSourceOptions {
  source?: LiveMasjidSourceConfig;
  knownAudioUrls?: Iterable<string>;
  limit?: number;
}

export interface SourceFetchResponse {
  ok: boolean;
  status: number;
  text: () => Promise<string>;
}

export type SourceFetcher = (input: string) => Promise<SourceFetchResponse>;

export type { SourceProvider };
