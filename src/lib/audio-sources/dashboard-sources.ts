import type { Source } from "@/types/dashboard";
import {
  LIVE_MASJID_SOURCE_CONFIG,
  MASJID_SITE_SCAN_URL,
  MASJID_SITE_SOURCE_CONFIG,
  MEGA_DRIVE_SHARE_URL,
  MIXLR_RECORDINGS_URL,
} from "./config";

export const DASHBOARD_SOURCES: Source[] = [
  {
    name: MASJID_SITE_SOURCE_CONFIG.name,
    type: "edited",
    icon: "globe",
    status: "active",
    provider: "masjid-site",
    lastSync: "15 min ago",
    newFiles: 3,
    scanUrl: MASJID_SITE_SCAN_URL,
    scannerMode: "recordings-page",
  },
  {
    name: "Mega Drive",
    type: "edited",
    icon: "cloud",
    status: "active",
    provider: "mega-drive",
    lastSync: "1 hour ago",
    newFiles: 5,
    scanUrl: MEGA_DRIVE_SHARE_URL,
    scannerMode: "live-folder",
  },
  {
    name: "Mixlr",
    type: "live",
    icon: "radio",
    status: "active",
    provider: "mixlr",
    scanUrl: MIXLR_RECORDINGS_URL,
    scannerMode: "recordings-page",
  },
  {
    name: LIVE_MASJID_SOURCE_CONFIG.name,
    type: "live",
    icon: "wifi",
    status: "active",
    provider: "livemasjid",
    scanUrl: LIVE_MASJID_SOURCE_CONFIG.recordingsUrl,
    scannerMode: "generated-cdn",
    audioUrlPattern: `${LIVE_MASJID_SOURCE_CONFIG.cdnBaseUrl}/${LIVE_MASJID_SOURCE_CONFIG.slug}-{YYYYMMDD}-{Weekday}-{HHMMSS}.mp3`,
  },
];
