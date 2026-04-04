import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle, HardDrive, Rss, Save, TestTube2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";

type CloudDriveConfig = {
  provider: string;
  shareUrl: string;
  archiveFolder: string;
};

type PodcastFeedConfig = {
  feedUrl: string;
  websiteUrl: string;
  author: string;
};

type TestState = {
  status: "idle" | "success" | "error";
  message: string;
};

const STORAGE_KEYS = {
  cloudDrive: "hilal-settings-cloud-drive",
  podcastFeed: "hilal-settings-podcast-feed",
} as const;

const defaultCloudDriveConfig: CloudDriveConfig = {
  provider: "MEGA",
  shareUrl: "https://mega.nz/folder/pgdylAqC#rDkFm-2q47L3LZujtOkw1w",
  archiveFolder: "/Masjid Audio Archive",
};

const defaultPodcastFeedConfig: PodcastFeedConfig = {
  feedUrl: "https://masjidalhilal.com/feed",
  websiteUrl: "https://masjidalhilal.com",
  author: "Masjid Al Hilal",
};

const isValidHttpUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const testStateStyles: Record<TestState["status"], string> = {
  idle: "border-border/60 bg-background/80 text-muted-foreground",
  success: "border-success/30 bg-success/10 text-success",
  error: "border-destructive/30 bg-destructive/10 text-destructive",
};

const ConfigurationBlock = ({
  title,
  subtitle,
  icon: Icon,
  statusLabel,
  summary,
  testState,
  children,
  onSave,
  onTest,
}: {
  title: string;
  subtitle: string;
  icon: typeof HardDrive;
  statusLabel: string;
  summary: Array<{ label: string; value: string }>;
  testState: TestState;
  children: React.ReactNode;
  onSave: () => void;
  onTest: () => void;
}) => (
  <div className={cn("rounded-3xl bg-background/92 p-5 shadow-md backdrop-blur-xl", GLASS_BORDER)}>
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="flex items-center gap-3 min-w-0">
        <div className="rounded-full bg-primary/12 p-3 text-primary shadow-sm">
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <h3 className="font-semibold text-foreground">{title}</h3>
          <p className="text-sm text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <span className="rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs font-semibold text-success">
        {statusLabel}
      </span>
    </div>

    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 mb-4">
      {children}
    </div>

    <div className="rounded-2xl border border-border/50 bg-secondary/20 p-4 mb-4">
      <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
        {summary.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">{item.label}</span>
            <span className="font-medium text-foreground text-right">{item.value}</span>
          </div>
        ))}
      </div>
    </div>

    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className={cn("inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-medium", testStateStyles[testState.status])}>
        {testState.status === "success" ? (
          <CheckCircle className="h-4 w-4" />
        ) : testState.status === "error" ? (
          <AlertCircle className="h-4 w-4" />
        ) : (
          <TestTube2 className="h-4 w-4" />
        )}
        <span>{testState.message}</span>
      </div>

      <div className="flex gap-2">
        <Button variant="outline" className="rounded-xl" onClick={onTest}>
          <TestTube2 className="mr-2 h-4 w-4" />
          Test
        </Button>
        <Button className="rounded-xl" onClick={onSave}>
          <Save className="mr-2 h-4 w-4" />
          Save
        </Button>
      </div>
    </div>
  </div>
);

export const SettingsContent = () => {
  const [cloudDriveConfig, setCloudDriveConfig] = useState<CloudDriveConfig>(defaultCloudDriveConfig);
  const [podcastFeedConfig, setPodcastFeedConfig] = useState<PodcastFeedConfig>(defaultPodcastFeedConfig);
  const [cloudDriveTestState, setCloudDriveTestState] = useState<TestState>({
    status: "idle",
    message: "Add your drive details, then run a test.",
  });
  const [podcastFeedTestState, setPodcastFeedTestState] = useState<TestState>({
    status: "idle",
    message: "Add your feed details, then run a test.",
  });

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const savedCloudDriveConfig = window.localStorage.getItem(STORAGE_KEYS.cloudDrive);
    const savedPodcastFeedConfig = window.localStorage.getItem(STORAGE_KEYS.podcastFeed);

    if (savedCloudDriveConfig) {
      setCloudDriveConfig(JSON.parse(savedCloudDriveConfig));
    }

    if (savedPodcastFeedConfig) {
      setPodcastFeedConfig(JSON.parse(savedPodcastFeedConfig));
    }
  }, []);

  const cloudDriveSummary = useMemo(
    () => [
      { label: "Provider", value: cloudDriveConfig.provider || "Not set" },
      { label: "Archive Folder", value: cloudDriveConfig.archiveFolder || "Not set" },
    ],
    [cloudDriveConfig],
  );

  const podcastFeedSummary = useMemo(
    () => [
      { label: "Feed URL", value: podcastFeedConfig.feedUrl || "Not set" },
      { label: "Author", value: podcastFeedConfig.author || "Not set" },
    ],
    [podcastFeedConfig],
  );

  const saveCloudDriveConfig = () => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEYS.cloudDrive, JSON.stringify(cloudDriveConfig));
    }

    setCloudDriveTestState({
      status: "success",
      message: "Cloud drive settings saved locally.",
    });
    toast.success("Cloud Drive configuration saved");
  };

  const savePodcastFeedConfig = () => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEYS.podcastFeed, JSON.stringify(podcastFeedConfig));
    }

    setPodcastFeedTestState({
      status: "success",
      message: "Podcast feed settings saved locally.",
    });
    toast.success("Podcast Feed configuration saved");
  };

  const testCloudDriveConfig = () => {
    const hasRequiredValues =
      cloudDriveConfig.provider.trim().length > 0 &&
      cloudDriveConfig.archiveFolder.trim().length > 0 &&
      isValidHttpUrl(cloudDriveConfig.shareUrl);

    if (!hasRequiredValues) {
      setCloudDriveTestState({
        status: "error",
        message: "Add a valid share URL, provider, and archive folder before testing.",
      });
      toast.error("Cloud Drive test failed");
      return;
    }

    setCloudDriveTestState({
      status: "success",
      message: "Cloud drive configuration looks valid and ready for backend connection.",
    });
    toast.success("Cloud Drive test passed");
  };

  const testPodcastFeedConfig = () => {
    const hasRequiredValues =
      isValidHttpUrl(podcastFeedConfig.feedUrl) &&
      isValidHttpUrl(podcastFeedConfig.websiteUrl) &&
      podcastFeedConfig.author.trim().length > 0;

    if (!hasRequiredValues) {
      setPodcastFeedTestState({
        status: "error",
        message: "Add a valid feed URL, website URL, and author before testing.",
      });
      toast.error("Podcast Feed test failed");
      return;
    }

    setPodcastFeedTestState({
      status: "success",
      message: "Podcast feed configuration looks valid and ready for publishing setup.",
    });
    toast.success("Podcast Feed test passed");
  };

  return (
    <div className="glass-card">
      <div className="mb-5">
        <h2 className="font-semibold text-foreground">Destination Configuration</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Add your destination details here, save them locally, and run a quick validation test before wiring the backend publishing flow.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <ConfigurationBlock
          title="Cloud Drive"
          subtitle="Archive processed files to your cloud storage destination."
          icon={HardDrive}
          statusLabel="Archive"
          summary={cloudDriveSummary}
          testState={cloudDriveTestState}
          onSave={saveCloudDriveConfig}
          onTest={testCloudDriveConfig}
        >
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Provider</label>
            <Input
              value={cloudDriveConfig.provider}
              onChange={(event) => setCloudDriveConfig(current => ({ ...current, provider: event.target.value }))}
              placeholder="MEGA, Google Drive, Dropbox..."
              className="rounded-xl"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Share URL</label>
            <Input
              value={cloudDriveConfig.shareUrl}
              onChange={(event) => setCloudDriveConfig(current => ({ ...current, shareUrl: event.target.value }))}
              placeholder="https://mega.nz/folder/..."
              className="rounded-xl"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <label className="text-xs font-medium text-muted-foreground">Archive Folder</label>
            <Input
              value={cloudDriveConfig.archiveFolder}
              onChange={(event) => setCloudDriveConfig(current => ({ ...current, archiveFolder: event.target.value }))}
              placeholder="/Masjid Audio Archive"
              className="rounded-xl"
            />
          </div>
        </ConfigurationBlock>

        <ConfigurationBlock
          title="Podcast Feed"
          subtitle="Store your feed details and validate the publish destination."
          icon={Rss}
          statusLabel="Feed"
          summary={podcastFeedSummary}
          testState={podcastFeedTestState}
          onSave={savePodcastFeedConfig}
          onTest={testPodcastFeedConfig}
        >
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Feed URL</label>
            <Input
              value={podcastFeedConfig.feedUrl}
              onChange={(event) => setPodcastFeedConfig(current => ({ ...current, feedUrl: event.target.value }))}
              placeholder="https://example.com/feed"
              className="rounded-xl"
            />
          </div>
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Website URL</label>
            <Input
              value={podcastFeedConfig.websiteUrl}
              onChange={(event) => setPodcastFeedConfig(current => ({ ...current, websiteUrl: event.target.value }))}
              placeholder="https://example.com"
              className="rounded-xl"
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <label className="text-xs font-medium text-muted-foreground">Author / Publisher</label>
            <Input
              value={podcastFeedConfig.author}
              onChange={(event) => setPodcastFeedConfig(current => ({ ...current, author: event.target.value }))}
              placeholder="Masjid Al Hilal"
              className="rounded-xl"
            />
          </div>
        </ConfigurationBlock>
      </div>
    </div>
  );
};
