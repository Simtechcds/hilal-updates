import { MASJID_SITE_SOURCE_CONFIG, type ExistingAudioMatchReason } from "@/lib/audio-sources/index";
import type { SourceScanSnapshot } from "@/lib/source-scan-snapshot";
import type { Source } from "@/types/dashboard";
import type { ConfiguredSourceScanApi } from "./hooks/use-configured-source-scan";

export type FilterTab = {
  id: string;
  label: string;
};

export type ExistingAudioFeed = {
  id: string;
  category: string;
  url: string;
  enabled: boolean;
};

export type ExistingAudioScanResult = {
  id: string;
  label: string;
  type: "csv" | "rss";
  url: string;
  status: "success" | "configured" | "error";
  message: string;
  items: Array<{
    title: string;
    category?: string;
    topic?: string;
    year?: string;
    date?: string;
    speaker?: string;
    audioUrl?: string;
    episodeId?: string;
    duration?: string;
    fileSize?: string;
  }>;
};

export type { ExistingAudioMatchReason };

export type ExistingMatchRecord = {
  variants: string[];
  dateToken?: string;
  speakerToken?: string;
  categoryToken?: string;
  episodeId?: string;
  audioUrl?: string;
  /** Duration in seconds when known (CSV / RSS / scan). */
  durationSeconds?: number;
  /** File size in MB when known. */
  sizeMb?: number;
};

/** Pending / review / published items used to suppress false "New" badges. */
export type PipelineAudioRef = {
  title: string;
  speaker?: string;
  category?: string;
  album?: string;
  audioUrl?: string;
  source?: string;
};

export type ExistingAudioMatchOutcome = {
  matched: boolean;
  reason?: ExistingAudioMatchReason;
};

export type LikelyLiveMasjidType = "Likely Adhan" | "Likely Salaah" | "Likely Program";

const masjidSiteSectionLabels = MASJID_SITE_SOURCE_CONFIG.pages.map((page) => page.label);

export type MasjidSiteSectionLabel = (typeof masjidSiteSectionLabels)[number];

export type SpeakerMatchProfile = {
  normalized: string;
  tokens: string[];
  surname?: string;
};

export type SourcePreviewItem = {
  title: string;
  audioUrl?: string;
  source: string;
  duration?: string;
};

export type SourceMonitorProps = {
  onSendToReview?: (items: import("@/types/dashboard").AudioItem[]) => void | Promise<void>;
  queuedItemIds?: string[];
  /** Pending + review + published metadata for deep "already exists" matching. */
  pipelineItems?: PipelineAudioRef[];
  sourceView?: "review" | "new" | "existing";
  /** Keep sidebar New/Existing in sync when the in-page tabs change. */
  onSourceViewChange?: (view: "new" | "existing") => void;
  configuredScan: ConfiguredSourceScanApi;
  onScanSnapshotChange?: (snapshot: SourceScanSnapshot) => void;
};

export type ExistingSourceCardIcon = "globe" | "radio";

export type ExistingSourceCardProps = {
  id: "csv" | "rss";
  name: string;
  detail: string;
  icon: ExistingSourceCardIcon;
  enabled: boolean;
  resultCount: number;
  resultMessage: string;
  statusLabel: string;
  metaLabel: string;
  existingAudioLastScanLabel: string | null;
  onScrollToExistingBlock: (blockId: "csv" | "rss") => void;
};

export type SourceCardProps = {
  source: Source;
  scanResult?: import("@/lib/audio-sources/index").SourceScanSummary;
  onScrollToSourceResults: (provider?: Source["provider"]) => void;
  onOpenSourceLink: (url?: string) => void;
};

export type ExistingSummaryCard = {
  id: "csv" | "rss";
  visible: boolean;
  name: string;
  detail: string;
  icon: ExistingSourceCardIcon;
  enabled: boolean;
  resultCount: number;
  statusLabel: string;
  resultMessage: string;
  metaLabel: string;
};
