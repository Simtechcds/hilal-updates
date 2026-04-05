import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle, HardDrive, Rss, Save, TestTube2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import type { LucideIcon } from "lucide-react";

type CloudDriveConfig = {
  provider: string;
  shareUrl: string;
  archiveFolder: string;
};

type PodcastFeedConfig = {
  provider: string;
  feedUrl: string;
  websiteUrl: string;
  author: string;
  userId: string;
  apiKey: string;
};

type TestState = {
  status: "idle" | "success" | "error";
  message: string;
};

type SummaryItem = {
  label: string;
  value: string;
};

type ConfigurationBlockProps = {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  statusLabel: string;
  summary: SummaryItem[];
  testState: TestState;
  children: React.ReactNode;
  onSave: () => void;
  onTest: () => void;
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
  provider: "Captivate",
  feedUrl: "https://masjidalhilal.com/feed",
  websiteUrl: "https://masjidalhilal.com",
  author: "Masjid Al Hilal",
  userId: "",
  apiKey: "",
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

const createIdleTestState = (message: string): TestState => ({
  status: "idle",
  message,
});

const readStoredConfig = <T,>(storageKey: string, fallbackValue: T) => {
  if (typeof window === "undefined") {
    return fallbackValue;
  }

  const storedValue = window.localStorage.getItem(storageKey);

  if (!storedValue) {
    return fallbackValue;
  }

  try {
    return JSON.parse(storedValue) as T;
  } catch {
    return fallbackValue;
  }
};

const persistConfig = <T,>(storageKey: string, value: T) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(storageKey, JSON.stringify(value));
};

const ConfigField = ({
  label,
  value,
  placeholder,
  onChange,
  type = "text",
  fullWidth = false,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  type?: string;
  fullWidth?: boolean;
}) => (
  <div className={cn("space-y-2", fullWidth && "sm:col-span-2")}>
    <label className="text-xs font-medium text-muted-foreground">{label}</label>
    <Input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      className="rounded-xl"
    />
  </div>
);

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
}: ConfigurationBlockProps) => (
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
  const [cloudDriveTestState, setCloudDriveTestState] = useState<TestState>(
    createIdleTestState("Add your drive details, then run a test."),
  );
  const [podcastFeedTestState, setPodcastFeedTestState] = useState<TestState>(
    createIdleTestState("Add your feed details, then run a test."),
  );

  useEffect(() => {
    setCloudDriveConfig(readStoredConfig(STORAGE_KEYS.cloudDrive, defaultCloudDriveConfig));
    setPodcastFeedConfig(readStoredConfig(STORAGE_KEYS.podcastFeed, defaultPodcastFeedConfig));
  }, []);

  const cloudDriveSummary = useMemo<SummaryItem[]>(
    () => [
      { label: "Provider", value: cloudDriveConfig.provider || "Not set" },
      { label: "Archive Folder", value: cloudDriveConfig.archiveFolder || "Not set" },
    ],
    [cloudDriveConfig],
  );

  const podcastFeedSummary = useMemo<SummaryItem[]>(
    () => [
      { label: "Provider", value: podcastFeedConfig.provider || "Not set" },
      { label: "Feed URL", value: podcastFeedConfig.feedUrl || "Not set" },
      { label: "User ID", value: podcastFeedConfig.userId || "Not set" },
      { label: "Author", value: podcastFeedConfig.author || "Not set" },
      { label: "API Key", value: podcastFeedConfig.apiKey ? "Saved locally" : "Not set" },
    ],
    [podcastFeedConfig],
  );

  const saveCloudDriveConfig = () => {
    persistConfig(STORAGE_KEYS.cloudDrive, cloudDriveConfig);
    setCloudDriveTestState({
      status: "success",
      message: "Cloud drive settings saved locally.",
    });
    toast.success("Cloud Drive configuration saved");
  };

  const savePodcastFeedConfig = () => {
    persistConfig(STORAGE_KEYS.podcastFeed, podcastFeedConfig);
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
      podcastFeedConfig.provider.trim().length > 0 &&
      isValidHttpUrl(podcastFeedConfig.feedUrl) &&
      isValidHttpUrl(podcastFeedConfig.websiteUrl) &&
      podcastFeedConfig.author.trim().length > 0 &&
      podcastFeedConfig.userId.trim().length > 0 &&
      podcastFeedConfig.apiKey.trim().length > 0;

    if (!hasRequiredValues) {
      setPodcastFeedTestState({
        status: "error",
        message: "Add provider, feed URL, website URL, user ID, and API key before testing.",
      });
      toast.error("Podcast Feed test failed");
      return;
    }

    setPodcastFeedTestState({
      status: "success",
      message: "Captivate podcast configuration looks valid and ready for backend publishing setup.",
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
          <ConfigField
            label="Provider"
            value={cloudDriveConfig.provider}
            onChange={(value) => setCloudDriveConfig(current => ({ ...current, provider: value }))}
            placeholder="MEGA, Google Drive, Dropbox..."
          />
          <ConfigField
            label="Share URL"
            value={cloudDriveConfig.shareUrl}
            onChange={(value) => setCloudDriveConfig(current => ({ ...current, shareUrl: value }))}
            placeholder="https://mega.nz/folder/..."
          />
          <ConfigField
            label="Archive Folder"
            value={cloudDriveConfig.archiveFolder}
            onChange={(value) => setCloudDriveConfig(current => ({ ...current, archiveFolder: value }))}
            placeholder="/Masjid Audio Archive"
            fullWidth
          />
        </ConfigurationBlock>

        <ConfigurationBlock
          title="Podcast Feed"
          subtitle="Store your Captivate publishing details and validate the destination setup."
          icon={Rss}
          statusLabel={podcastFeedConfig.provider || "Feed"}
          summary={podcastFeedSummary}
          testState={podcastFeedTestState}
          onSave={savePodcastFeedConfig}
          onTest={testPodcastFeedConfig}
        >
          <ConfigField
            label="Provider"
            value={podcastFeedConfig.provider}
            onChange={(value) => setPodcastFeedConfig(current => ({ ...current, provider: value }))}
            placeholder="Captivate"
          />
          <ConfigField
            label="User ID"
            value={podcastFeedConfig.userId}
            onChange={(value) => setPodcastFeedConfig(current => ({ ...current, userId: value }))}
            placeholder="Captivate user ID"
          />
          <ConfigField
            label="Feed URL"
            value={podcastFeedConfig.feedUrl}
            onChange={(value) => setPodcastFeedConfig(current => ({ ...current, feedUrl: value }))}
            placeholder="https://example.com/feed"
          />
          <ConfigField
            label="Website URL"
            value={podcastFeedConfig.websiteUrl}
            onChange={(value) => setPodcastFeedConfig(current => ({ ...current, websiteUrl: value }))}
            placeholder="https://example.com"
          />
          <ConfigField
            label="Author / Publisher"
            value={podcastFeedConfig.author}
            onChange={(value) => setPodcastFeedConfig(current => ({ ...current, author: value }))}
            placeholder="Masjid Al Hilal"
          />
          <ConfigField
            label="Captivate API Key"
            value={podcastFeedConfig.apiKey}
            onChange={(value) => setPodcastFeedConfig(current => ({ ...current, apiKey: value }))}
            placeholder="Paste API key"
            type="password"
          />
          <div className="sm:col-span-2 rounded-2xl border border-info/30 bg-info/10 px-4 py-3 text-xs leading-5 text-info">
            Use this for local setup and testing only. For production, the Captivate API key should move to backend secret storage instead of staying in the browser.
          </div>
        </ConfigurationBlock>
      </div>
    </div>
  );
};
