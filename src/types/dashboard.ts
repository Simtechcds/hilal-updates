import { LucideIcon } from "lucide-react";

// Tab navigation types
export type TabId = "all" | "dashboard" | "pending" | "processing" | "review" | "published" | "settings";

// Status types used across dashboard
export type AudioStatus = "pending" | "processing" | "review" | "published";
export type StatusType = AudioStatus | "error" | "backup";

// Destination status types
export type DestinationStatus = "connected" | "active" | "synced" | "error";

// Audio item interface
export interface AudioItem {
  id: number;
  title: string;
  source: string;
  duration: string;
  size: string;
  detectedTime: string;
  status: AudioStatus;
  progress?: number;
  processingStep?: string;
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

export interface Source {
  name: string;
  type: SourceType;
  icon: SourceIconType;
  status: "active" | "monitoring";
  lastSync?: string;
  newFiles?: number;
}

// Detail item for cards
export interface DetailItem {
  label: string;
  value: string;
}
