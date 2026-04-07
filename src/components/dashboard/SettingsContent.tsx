import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle, HardDrive, Rss, Save, TestTube2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import {
  defaultCloudDriveConfig,
  defaultPodcastFeedConfig,
  PUBLISH_CONFIG_STORAGE_KEYS,
  persistStoredPublishConfig,
  readStoredPublishConfig,
  type CloudDriveConfig,
  type PodcastFeedConfig,
} from "@/lib/publish-config";
import {
  defaultPublishDestinationSettings,
  persistPublishDestinationSettings,
  readPublishDestinationSettings,
  type PublishDestinationSettings,
} from "@/lib/publish-destinations";
import type { LucideIcon } from "lucide-react";

type TestState = {
  status: "idle" | "success" | "error";
  message: string;
};

type SummaryItem = {
  label: string;
  value: string;
};

type PodcastRuntimeState = {
  credentialsConfigured: boolean;
  livePublishReady: boolean;
  credentialEnvKeys: {
    userIdEnv: string;
    apiKeyEnv: string;
  };
  credentialsValidated?: boolean;
  showCount?: number;
  validationMessage?: string;
};

type ConfigurationBlockProps = {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  statusLabel: string;
  enabled: boolean;
  enabledLabel: string;
  onEnabledChange: (enabled: boolean) => void;
  summary: SummaryItem[];
  testState: TestState;
  children: React.ReactNode;
  onSave: () => void;
  onTest: () => void;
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

const getPodcastRuntimeBadge = (runtime: PodcastRuntimeState) => {
  if (runtime.credentialsValidated) {
    return {
      label: "Live Ready",
      className: "border-green-700/30 bg-green-700/10 text-green-800",
    };
  }

  return {
    label: "Dry Run",
    className: "border-blue-700/30 bg-blue-700/10 text-blue-800",
  };
};

const createIdleTestState = (message: string): TestState => ({
  status: "idle",
  message,
});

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
  enabled,
  enabledLabel,
  onEnabledChange,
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
      <div className="flex items-center gap-3 rounded-2xl border border-border/50 bg-secondary/20 px-3 py-2">
        <div className="text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{statusLabel}</p>
          <p className={cn("text-xs font-medium", enabled ? "text-green-700" : "text-slate-600")}>
            {enabled ? enabledLabel : "Disabled"}
          </p>
        </div>
        <Switch checked={enabled} onCheckedChange={onEnabledChange} />
      </div>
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
  const [publishDestinations, setPublishDestinations] = useState<PublishDestinationSettings>(
    defaultPublishDestinationSettings,
  );
  const [cloudDriveTestState, setCloudDriveTestState] = useState<TestState>(
    createIdleTestState("Add your drive details, then run a test."),
  );
  const [podcastFeedTestState, setPodcastFeedTestState] = useState<TestState>(
    createIdleTestState("Add your feed details, then run a test."),
  );
  const [podcastRuntime, setPodcastRuntime] = useState<PodcastRuntimeState>({
    credentialsConfigured: false,
    livePublishReady: false,
    credentialEnvKeys: {
      userIdEnv: "CAPTIVATE_USER_ID",
      apiKeyEnv: "CAPTIVATE_API_KEY",
    },
  });

  useEffect(() => {
    setCloudDriveConfig(readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive, defaultCloudDriveConfig));
    setPodcastFeedConfig(readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.podcastFeed, defaultPodcastFeedConfig));
    setPublishDestinations(readPublishDestinationSettings());

    fetch("/api/publish-runtime")
      .then((response) => response.json())
      .then((payload) => {
        if (payload?.ok && payload.captivate) {
          setPodcastRuntime(payload.captivate as PodcastRuntimeState);
        }
      })
      .catch(() => {
        setPodcastRuntime((current) => current);
      });
  }, []);

  const cloudDriveSummary = useMemo<SummaryItem[]>(
    () => [
      { label: "Provider", value: cloudDriveConfig.provider || "Not set" },
      { label: "Archive Folder", value: cloudDriveConfig.archiveFolder || "Not set" },
      { label: "Publishing", value: publishDestinations.cloudDriveEnabled ? "Enabled" : "Disabled" },
    ],
    [cloudDriveConfig, publishDestinations.cloudDriveEnabled],
  );

  const podcastFeedSummary = useMemo<SummaryItem[]>(
    () => [
      { label: "Provider", value: podcastFeedConfig.provider || "Not set" },
      { label: "Feed URL", value: podcastFeedConfig.feedUrl || "Not set" },
      { label: "Author", value: podcastFeedConfig.author || "Not set" },
      { label: "Server Credentials", value: podcastRuntime.credentialsConfigured ? "Configured" : "Missing" },
      { label: "API Access", value: podcastRuntime.credentialsValidated ? "Verified" : "Not verified" },
      { label: "API Mode", value: podcastRuntime.livePublishReady ? "Live ready" : "Dry-run fallback" },
      { label: "Publishing", value: publishDestinations.podcastEnabled ? "Enabled" : "Disabled" },
    ],
    [podcastFeedConfig, podcastRuntime, publishDestinations.podcastEnabled],
  );
  const podcastRuntimeBadge = useMemo(
    () => getPodcastRuntimeBadge(podcastRuntime),
    [podcastRuntime],
  );

  const saveCloudDriveConfig = () => {
    persistStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive, cloudDriveConfig);
    persistPublishDestinationSettings(publishDestinations);
    setCloudDriveTestState({
      status: "success",
      message: publishDestinations.cloudDriveEnabled
        ? "Cloud drive settings saved and publishing is enabled."
        : "Cloud drive settings saved locally. Publishing is disabled.",
    });
    toast.success("Cloud Drive configuration saved");
  };

  const savePodcastFeedConfig = () => {
    persistStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.podcastFeed, podcastFeedConfig);
    persistPublishDestinationSettings(publishDestinations);
    setPodcastFeedTestState({
      status: "success",
      message: publishDestinations.podcastEnabled
        ? "Podcast feed settings saved and publishing is enabled."
        : "Podcast feed settings saved locally. Publishing is disabled.",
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

  const testPodcastFeedConfig = async () => {
    const hasRequiredValues =
      podcastFeedConfig.provider.trim().length > 0 &&
      isValidHttpUrl(podcastFeedConfig.feedUrl) &&
      isValidHttpUrl(podcastFeedConfig.websiteUrl) &&
      podcastFeedConfig.author.trim().length > 0;

    if (!hasRequiredValues) {
      setPodcastFeedTestState({
        status: "error",
        message: "Add provider, feed URL, website URL, and author before testing.",
      });
      toast.error("Podcast Feed test failed");
      return;
    }

    if (!podcastRuntime.credentialsConfigured) {
      setPodcastFeedTestState({
        status: "error",
        message: `Add ${podcastRuntime.credentialEnvKeys.userIdEnv} and ${podcastRuntime.credentialEnvKeys.apiKeyEnv} to server env before live publishing.`,
      });
      toast.error("Podcast Feed server env missing");
      return;
    }

    try {
      const response = await fetch("/api/publish-runtime?validate=1");
      const payload = await response.json();

      if (!response.ok || !payload?.ok || !payload.captivate) {
        throw new Error(payload?.error || "Unable to validate Captivate runtime.");
      }

      const nextRuntime = payload.captivate as PodcastRuntimeState;
      setPodcastRuntime(nextRuntime);

      if (!nextRuntime.credentialsValidated) {
        setPodcastFeedTestState({
          status: "error",
          message: nextRuntime.validationMessage || "Captivate server env is configured but authentication failed.",
        });
        toast.error("Podcast Feed test failed", {
          description: nextRuntime.validationMessage || "Captivate runtime validation failed.",
        });
        return;
      }

      setPodcastFeedTestState({
        status: "success",
        message: nextRuntime.validationMessage || "Captivate feed details and server credentials are ready for live publishing.",
      });
      toast.success("Podcast Feed test passed", {
        description: nextRuntime.showCount
          ? `Captivate API access verified for ${nextRuntime.showCount} show${nextRuntime.showCount === 1 ? "" : "s"}.`
          : "Captivate API access verified.",
      });
      return;
    } catch (error) {
      setPodcastFeedTestState({
        status: "error",
        message: error instanceof Error ? error.message : "Unable to validate Captivate runtime.",
      });
      toast.error("Podcast Feed test failed", {
        description: error instanceof Error ? error.message : "Unable to validate Captivate runtime.",
      });
      return;
    }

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
          enabled={publishDestinations.cloudDriveEnabled}
          enabledLabel="Cloud Drive On"
          onEnabledChange={(enabled) =>
            setPublishDestinations((current) => ({ ...current, cloudDriveEnabled: enabled }))
          }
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
          enabled={publishDestinations.podcastEnabled}
          enabledLabel="Podcast On"
          onEnabledChange={(enabled) =>
            setPublishDestinations((current) => ({ ...current, podcastEnabled: enabled }))
          }
          summary={podcastFeedSummary}
          testState={podcastFeedTestState}
          onSave={savePodcastFeedConfig}
          onTest={testPodcastFeedConfig}
        >
          <div className="sm:col-span-2 flex flex-wrap items-center gap-2 rounded-2xl border border-border/50 bg-secondary/20 px-4 py-3">
            <span className={cn("inline-flex rounded-full border px-3 py-1 text-xs font-semibold", podcastRuntimeBadge.className)}>
              {podcastRuntimeBadge.label}
            </span>
            <span className="text-xs text-muted-foreground">
              {podcastRuntime.validationMessage || "Run Test to verify whether Captivate can publish live."}
            </span>
          </div>
          <ConfigField
            label="Provider"
            value={podcastFeedConfig.provider}
            onChange={(value) => setPodcastFeedConfig(current => ({ ...current, provider: value }))}
            placeholder="Captivate"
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
          <div className="sm:col-span-2 rounded-2xl border border-blue-700/20 bg-blue-700/10 px-4 py-3 text-xs leading-5 text-blue-800">
            Captivate credentials now load from server env keys:
            {" "}
            {podcastRuntime.credentialEnvKeys.userIdEnv}
            {" "}
            and
            {" "}
            {podcastRuntime.credentialEnvKeys.apiKeyEnv}
            .
            {" "}
            This keeps podcast secrets out of the browser and allows live publish mode when the runtime is configured.
          </div>
        </ConfigurationBlock>
      </div>
    </div>
  );
};
