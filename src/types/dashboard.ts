// Tab navigation types
export type TabId = "all" | "dashboard" | "sources" | "sources-new" | "sources-existing" | "pending" | "processing" | "review" | "published" | "notifications" | "help" | "settings" | "automation" | "logs";

// Status types used across dashboard
export type AudioStatus = "pending" | "processing" | "review" | "published";
export type StatusType = AudioStatus | "error" | "backup";

// Destination status types
export type DestinationStatus = "connected" | "active" | "synced" | "error";

// Audio item interface
export interface AudioItem {
  id: number | string;
  title: string;
  source: string;
  duration: string;
  size: string;
  detectedTime: string;
  status: AudioStatus;
  progress?: number;
  processingStep?: string;
  audioUrl?: string;
}

// Pipeline counts
export interface PipelineCounts {
  pending: number;
  processing: number;
  review: number;
  published: number;
}

// Source types
export type SourceType = "edited" | "live";
export type SourceIconType = "globe" | "cloud" | "radio" | "wifi";
export type SourceProvider = "masjid-site" | "dropbox" | "mixlr" | "livemasjid" | "mega-drive";
export type SourceScannerMode = "manual" | "recordings-page" | "generated-cdn" | "live-folder";

export interface Source {
  name: string;
  type: SourceType;
  icon: SourceIconType;
  status: "active" | "monitoring";
  provider?: SourceProvider;
  lastSync?: string;
  newFiles?: number;
  scanUrl?: string;
  scannerMode?: SourceScannerMode;
  audioUrlPattern?: string;
}

// Detail item for cards
export interface DetailItem {
  label: string;
  value: string;
}
