import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle, Eye, EyeOff, HardDrive, Rss, Save, TestTube2 } from "lucide-react";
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

type MegaRuntimeState = {
  configured: boolean;
  valid: boolean;
  email?: string;
  uploadFolder?: string;
  shareUrl?: string;
  message: string;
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
  idle: "border-orange-600/30 bg-orange-600/10 text-orange-700",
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
  showPasswordToggle = false,
}: {
  label: string;
  value: string;
  placeholder: string;
  onChange: (value: string) => void;
  type?: string;
  fullWidth?: boolean;
  showPasswordToggle?: boolean;
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputType = showPasswordToggle ? (showPassword ? "text" : "password") : type;

  return (
    <div className={cn("space-y-1", fullWidth && "sm:col-span-2")}>
      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</label>
      <div className="relative">
        <Input
          type={inputType}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className="h-10 rounded-full border border-slate-300/60 bg-slate-200/50 text-sm text-slate-700 font-medium shadow-sm px-4 focus:bg-white focus:border-slate-400"
        />
        {showPasswordToggle && (
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 transition-colors"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
    </div>
  );
};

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
  <div className={cn("rounded-2xl bg-background/92 p-4 sm:p-5 shadow-md backdrop-blur-xl", GLASS_BORDER)}>
    {/* Header */}
    <div className="flex items-start justify-between gap-3 mb-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="rounded-xl bg-primary/10 p-2 text-primary">
          <Icon className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-foreground">{title}</h3>
          <p className="text-xs text-muted-foreground hidden sm:block">{subtitle}</p>
        </div>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span className={cn("text-xs font-medium", enabled ? "text-green-700" : "text-slate-500")}>
          {enabled ? enabledLabel : "Off"}
        </span>
        <Switch checked={enabled} onCheckedChange={onEnabledChange} />
      </div>
    </div>

    {/* Input Fields */}
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 mb-4">
      {children}
    </div>

    {/* Summary Grid */}
    <div className="rounded-xl bg-slate-50/60 border border-border/20 p-3 mb-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        {summary.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-2 rounded-full border border-slate-300/60 bg-slate-200/50 px-4 py-2">
            <span className="text-slate-500 font-medium">{item.label}</span>
            <span className="font-bold text-slate-700 truncate">{item.value}</span>
          </div>
        ))}
      </div>
    </div>

    {/* Test State + Actions */}
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium", testStateStyles[testState.status])}>
        {testState.status === "success" ? (
          <CheckCircle className="h-3.5 w-3.5" />
        ) : testState.status === "error" ? (
          <AlertCircle className="h-3.5 w-3.5" />
        ) : (
          <TestTube2 className="h-3.5 w-3.5" />
        )}
        <span className="line-clamp-1">{testState.message}</span>
      </div>

      <div className="flex gap-2 shrink-0">
        <Button variant="outline" size="sm" className="rounded-full border-blue-600/30 bg-blue-600/10 text-blue-700 hover:bg-blue-600/20 px-5" onClick={onTest}>
          <TestTube2 className="mr-1.5 h-3.5 w-3.5" />
          Test
        </Button>
        <Button size="sm" className="rounded-full px-5" onClick={onSave}>
          <Save className="mr-1.5 h-3.5 w-3.5" />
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
  const [megaRuntime, setMegaRuntime] = useState<MegaRuntimeState>({
    configured: false,
    valid: false,
    message: "Loading MEGA configuration...",
  });

  useEffect(() => {
    setCloudDriveConfig(readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive, defaultCloudDriveConfig));
    setPodcastFeedConfig(readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.podcastFeed, defaultPodcastFeedConfig));
    setPublishDestinations(readPublishDestinationSettings());

    fetch("/api/publish-runtime")
      .then((response) => response.json())
      .then((payload) => {
        if (payload?.ok) {
          if (payload.captivate) {
            setPodcastRuntime(payload.captivate as PodcastRuntimeState);
          }
          if (payload.mega) {
            setMegaRuntime(payload.mega as MegaRuntimeState);
            // Pre-fill form with .env values if available
            if (payload.mega.configured) {
              setCloudDriveConfig(current => ({
                ...current,
                email: payload.mega.email || current.email,
                uploadFolder: payload.mega.uploadFolder || current.archiveFolder,
                shareUrl: payload.mega.shareUrl || current.shareUrl,
              }));
            }
          }
        }
      })
      .catch(() => {
        setPodcastRuntime((current) => current);
        setMegaRuntime((current) => current);
      });
  }, []);

  const cloudDriveSummary = useMemo<SummaryItem[]>(
    () => [
      { label: "Provider", value: cloudDriveConfig.provider || "Not set" },
      { label: "Upload Folder", value: cloudDriveConfig.archiveFolder || "Not set" },
      { label: "MEGA Account", value: cloudDriveConfig.email || "Not configured" },
      { label: "Server Credentials", value: megaRuntime.configured ? "In .env file" : "Not in .env" },
      { label: "Publishing", value: publishDestinations.cloudDriveEnabled ? "Enabled" : "Disabled" },
    ],
    [cloudDriveConfig, publishDestinations.cloudDriveEnabled, megaRuntime.configured],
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

  const testCloudDriveConfig = async () => {
    setCloudDriveTestState({ status: "idle", message: "Testing MEGA credentials..." });

    const hasRequiredValues =
      cloudDriveConfig.provider.trim().length > 0 &&
      cloudDriveConfig.archiveFolder.trim().length > 0 &&
      cloudDriveConfig.email.trim().length > 0 &&
      cloudDriveConfig.password.trim().length > 0;

    if (!hasRequiredValues) {
      setCloudDriveTestState({
        status: "error",
        message: "Add provider, archive folder, email, and password before testing.",
      });
      toast.error("Cloud Drive test failed");
      return;
    }

    try {
      const response = await fetch("/api/test-mega-credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: cloudDriveConfig.email,
          password: cloudDriveConfig.password,
        }),
      });

      const result = await response.json();

      if (result.success) {
        setCloudDriveTestState({
          status: "success",
          message: `MEGA credentials verified. Account: ${result.accountInfo?.email || 'Connected'}`,
        });
        toast.success("Cloud Drive test passed");
      } else {
        setCloudDriveTestState({
          status: "error",
          message: result.message || "MEGA authentication failed",
        });
        toast.error("Cloud Drive test failed");
      }
    } catch (error) {
      setCloudDriveTestState({
        status: "error",
        message: "Unable to test MEGA credentials. Check your connection.",
      });
      toast.error("Cloud Drive test failed");
    }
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
            placeholder="MEGA"
          />
          <ConfigField
            label="Upload Folder Path"
            value={cloudDriveConfig.archiveFolder}
            onChange={(value) => setCloudDriveConfig(current => ({ ...current, archiveFolder: value }))}
            placeholder="/Masjid Audio Archive"
          />
          <div className="sm:col-span-2 rounded-full border border-blue-300/60 bg-blue-100/50 px-4 py-2 text-[11px] text-blue-700 font-medium">
            {megaRuntime.configured 
              ? `✓ MEGA credentials loaded from .env.local file (${megaRuntime.email})`
              : "Add MEGA_EMAIL and MEGA_PASSWORD to .env.local file for secure storage. Browser values are for testing only."}
          </div>
          <ConfigField
            label="MEGA Email"
            value={cloudDriveConfig.email}
            onChange={(value) => setCloudDriveConfig(current => ({ ...current, email: value }))}
            placeholder="your-email@example.com"
            type="email"
          />
          <ConfigField
            label="MEGA Password"
            value={cloudDriveConfig.password}
            onChange={(value) => setCloudDriveConfig(current => ({ ...current, password: value }))}
            placeholder="Your MEGA password"
            type="password"
            showPasswordToggle={true}
          />
          <ConfigField
            label="Share URL (Folder where files are uploaded)"
            value={cloudDriveConfig.shareUrl}
            onChange={(value) => setCloudDriveConfig(current => ({ ...current, shareUrl: value }))}
            placeholder="https://mega.nz/folder/..."
            fullWidth
          />
          <div className="sm:col-span-2 rounded-full border border-amber-300/60 bg-amber-100/50 px-4 py-2 text-[11px] text-amber-700 font-medium">
            Share URL should point to the same folder as Upload Folder Path. Get this by right-clicking your MEGA folder → "Get MEGA link".
          </div>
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
          <div className="sm:col-span-2 flex flex-wrap items-center gap-2 rounded-full border border-slate-300/60 bg-slate-200/50 px-4 py-2">
            <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold", podcastRuntimeBadge.className)}>
              {podcastRuntimeBadge.label}
            </span>
            <span className="text-[11px] text-slate-600 font-medium">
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
          <div className="sm:col-span-2 rounded-full border border-blue-300/60 bg-blue-100/50 px-4 py-2 text-[11px] text-blue-700 font-medium">
            Credentials load from server env: <span className="font-bold">{podcastRuntime.credentialEnvKeys.userIdEnv}</span> and <span className="font-bold">{podcastRuntime.credentialEnvKeys.apiKeyEnv}</span>. This keeps secrets out of the browser.
          </div>
        </ConfigurationBlock>
      </div>
    </div>
  );
};
