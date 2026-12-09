import { Bell, CheckCircle2, Cloud, Eye, HelpCircle, RadioTower, Settings, Upload } from "lucide-react";
import { cn } from "@/lib/utils";
import { GLASS_BORDER, GLASS_SURFACE } from "@/lib/constants";
import { IHILAL_SITE_URL, MASJID_SITE_URL, UPDATES_SITE_URL } from "@/lib/site";

const helpCardClassName = cn("rounded-3xl border-2 p-5 shadow-md", GLASS_SURFACE, GLASS_BORDER);
const helpBulletClassName = "flex items-start gap-3 text-sm leading-6 text-foreground/80";

const helpSections = [
  {
    title: "Start Here",
    icon: HelpCircle,
    tone: "text-primary bg-primary/10",
    items: [
      "Dashboard gives a quick overview of queue counts, automation status, and overall health.",
      "Audio Sources is where scans happen for Masjid Site, MEGA, Mixlr, and Live Masjid.",
      "Tagging holds recordings that still need title, speaker, or category before approval.",
      "Approve is for final checks and publishing to Dropbox and Captivate.",
    ],
  },
  {
    title: "Source Monitoring",
    icon: RadioTower,
    tone: "text-info bg-info/10",
    items: [
      "Masjid Site scans known programme pages and follows iframe embeds to audio listings.",
      "Dropbox is configured as the cloud archive destination for uploaded audio files.",
      "Mixlr and Live Masjid show snapshot-based results in browser mode and should use backend scans in production.",
      "Monitoring means the app watches the source; it does not mean the stream is live right now.",
    ],
  },
  {
    title: "Processing Workflow",
    icon: Eye,
    tone: "text-warning bg-warning/10",
    items: [
      "Select New audio in Audio Sources and click Send to process to queue it immediately when metadata parses cleanly.",
      "Items with missing title, speaker, or category land in Tagging until you fix and send them to Approve.",
      "Approve is where admins confirm final title, speaker, album, bitrate, and release metadata before publishing.",
      "Turn on Auto-process in Automation to publish complete items without opening Approve.",
    ],
  },
  {
    title: "Publishing",
    icon: Upload,
    tone: "text-success bg-success/10",
    items: [
      "Published shows what has already been exported to the archive and podcast destinations.",
      "Use this section to confirm the latest release, export time, and destination sync status.",
      "If something is missing from Published, first check Notifications and Approve.",
      "Any publishing error should create a system notification and stay visible until resolved.",
    ],
  },
  {
    title: "Notifications",
    icon: Bell,
    tone: "text-violet-600 bg-violet-500/10",
    items: [
      "Use notifications for new source findings, approve queue items, and system warnings.",
      "Admins should check notifications first when something looks missing from a source or destination.",
      "Unread notifications should represent actions worth attention, not minor background events.",
      "Toasts are for quick feedback; Notifications is the place for persistent activity and alerts.",
    ],
  },
  {
    title: "Settings",
    icon: Settings,
    tone: "text-slate-600 bg-slate-500/10",
    items: [
      "Settings is where destination configuration, automation defaults, and source behavior should live.",
      "Use it to manage cloud archive details, podcast output, scan intervals, and approval rules.",
      "Admins should keep source links and publish destinations current whenever external links change.",
      "Any backend secrets or API credentials should live securely on the server, never in the frontend.",
    ],
  },
];

const quickChecks = [
  "If a source card says Snapshot, the browser is showing safe fallback data and not a live backend scan.",
  "If a source card says No new audio, the latest scan did not produce unseen files for that source.",
  "If a source card says Scan error, check Notifications and then retry the scan.",
  "If users cannot find an audio file, check Source Monitoring, then Tagging, then Approve, then Published.",
];

export const HelpContent = () => {
  return (
    <div className="space-y-6">
      <div className={cn("rounded-3xl p-6 shadow-lg", GLASS_SURFACE, GLASS_BORDER)}>
        <div className="flex items-start gap-3">
          <div className="rounded-full bg-primary/12 p-3 text-primary shadow-sm">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-semibold text-foreground">Help Center</h2>
            <p className="mt-1 max-w-3xl text-sm leading-6 text-foreground/75">
              This page is the in-app guide for admins and users. Use it to understand where audio comes from, how it moves through the queues, and where to check when something looks wrong.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium">
              <a href={UPDATES_SITE_URL} className="text-primary hover:underline" target="_blank" rel="noreferrer">
                updates.ihilal.durban
              </a>
              <a href={IHILAL_SITE_URL} className="text-primary hover:underline" target="_blank" rel="noreferrer">
                ihilal.durban
              </a>
              <a href={MASJID_SITE_URL} className="text-primary hover:underline" target="_blank" rel="noreferrer">
                alhilal.co.za
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {helpSections.map((section) => {
          const Icon = section.icon;

          return (
            <div key={section.title} className={helpCardClassName}>
              <div className="flex items-center gap-3 mb-4">
                <div className={cn("rounded-full p-2.5 shadow-sm", section.tone)}>
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="font-semibold text-foreground">{section.title}</h3>
              </div>
              <div className="space-y-3">
                {section.items.map((item) => (
                  <div key={item} className={helpBulletClassName}>
                    <span className="mt-2 h-2 w-2 rounded-full bg-primary shrink-0 shadow-sm" />
                    <span className="font-medium">{item}</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className={helpCardClassName}>
        <div className="flex items-center gap-3 mb-4">
          <div className="rounded-full bg-success/12 p-2.5 text-success shadow-sm">
            <Cloud className="h-4 w-4" />
          </div>
          <h3 className="font-semibold text-foreground">Quick Checks</h3>
        </div>
        <div className="space-y-3">
          {quickChecks.map((item) => (
            <div key={item} className={helpBulletClassName}>
              <span className="mt-2 h-2 w-2 rounded-full bg-success shrink-0 shadow-sm" />
              <span className="font-medium">{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
