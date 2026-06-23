import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle, Eye, EyeOff, HardDrive, Rss, Save, TestTube2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { getApiUrl } from "@/lib/api-client";
import { getPublishWorkerErrorMessage, LOCAL_PUBLISH_WORKER_MESSAGE, readJsonSafely } from "@/lib/publish-worker";
import {
  defaultCloudDriveConfig,
  PUBLISH_CONFIG_STORAGE_KEYS,
  persistStoredPublishConfig,
  readStoredPublishConfig,
  type CloudDriveConfig,
} from "@/lib/publish-config";
import {
  defaultPublishDestinationSettings,
  persistPublishDestinationSettings,
  readPublishDestinationSettings,
  type PublishDestinationSettings,
} from "@/lib/publish-destinations";
import type { LucideIcon } from "lucide-react";
import { resetWorkspace } from "@/lib/reset-workspace";
import { CAPTIVATE_PROGRAMME_FEED_COUNT, CAPTIVATE_PROGRAMME_FEEDS } from "@/lib/captivate-feeds";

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

type DropboxRuntimeState = {
  configured: boolean;
  valid: boolean;
  usesRefreshToken?: boolean;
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
  afterSummary?: React.ReactNode;
  onSave: () => void;
  onTest: () => void;
};

const CaptivateProgrammeList = () => (
  <div className="mt-3 border-t border-border/20 pt-3">
    <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
      Configured programmes (read-only)
    </p>
    <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">
      {CAPTIVATE_PROGRAMME_FEEDS.map((feed) => (
        <li
          key={feed.url}
          className="flex flex-col gap-0.5 rounded-lg border border-slate-300/50 bg-slate-200/40 px-3 py-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-2"
        >
          <span className="font-semibold text-slate-700 shrink-0">{feed.label}</span>
          <span className="truncate text-slate-500 font-medium">{feed.url.replace("https://", "")}</span>
        </li>
      ))}
    </ul>
  </div>
);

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
  afterSummary,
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
      {afterSummary}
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
  const [publishDestinations, setPublishDestinations] = useState<PublishDestinationSettings>(
    defaultPublishDestinationSettings,
  );
  const [cloudDriveTestState, setCloudDriveTestState] = useState<TestState>(
    createIdleTestState("Add your drive details, then run a test."),
  );
  const [podcastFeedTestState, setPodcastFeedTestState] = useState<TestState>(
    createIdleTestState("Add Captivate credentials to .env, then run Test."),
  );
  const [podcastRuntime, setPodcastRuntime] = useState<PodcastRuntimeState>({
    credentialsConfigured: false,
    livePublishReady: false,
    credentialEnvKeys: {
      userIdEnv: "CAPTIVATE_USER_ID",
      apiKeyEnv: "CAPTIVATE_API_KEY",
    },
  });
  const [dropboxRuntime, setDropboxRuntime] = useState<DropboxRuntimeState>({
    configured: false,
    valid: false,
    message: "Loading Dropbox configuration...",
  });

  useEffect(() => {
    setCloudDriveConfig(readStoredPublishConfig(PUBLISH_CONFIG_STORAGE_KEYS.cloudDrive, defaultCloudDriveConfig));
    setPublishDestinations(readPublishDestinationSettings());

    fetch(getApiUrl("/api/publish-runtime"))
      .then(async (response) => {
        const { payload, text } = await readJsonSafely(response);

        if (!response.ok || !payload?.ok) {
          throw new Error(
            getPublishWorkerErrorMessage({
              response,
              text: String(payload?.error || text),
              fallback: "Unable to read publish runtime.",
            }),
          );
        }

        return payload;
      })
      .then((payload) => {
        if (payload?.ok) {
          if (payload.captivate) {
            setPodcastRuntime(payload.captivate as PodcastRuntimeState);
          }
          if (payload.dropbox) {
            setDropboxRuntime(payload.dropbox as DropboxRuntimeState);
            // Pre-fill form with .env values if available
            if (payload.dropbox.configured) {
              setCloudDriveConfig(current => ({
                ...current,
                archiveFolder: payload.dropbox.uploadFolder || current.archiveFolder,
                shareUrl: payload.dropbox.shareUrl || current.shareUrl,
              }));
            }
          }
        }
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : LOCAL_PUBLISH_WORKER_MESSAGE;
        setPodcastRuntime((current) => ({
          ...current,
          validationMessage: message,
        }));
        setDropboxRuntime((current) => ({
          ...current,
          message,
        }));
      });
  }, []);

  const cloudDriveSummary = useMemo<SummaryItem[]>(
    () => [
      { label: "Provider", value: cloudDriveConfig.provider || "Not set" },
      { label: "Upload Folder", value: cloudDriveConfig.archiveFolder || "Not set" },
      { label: "Server Credentials", value: dropboxRuntime.configured
          ? (dropboxRuntime.usesRefreshToken ? "Refresh token (.env)" : "Static token (.env)")
          : "Not in .env" },
      { label: "Publishing", value: publishDestinations.cloudDriveEnabled ? "Enabled" : "Disabled" },
    ],
    [cloudDriveConfig, publishDestinations.cloudDriveEnabled, dropboxRuntime.configured, dropboxRuntime.usesRefreshToken],
  );

  const podcastFeedSummary = useMemo<SummaryItem[]>(
    () => [
      { label: "Server Credentials", value: podcastRuntime.credentialsConfigured ? "Configured" : "Missing" },
      {
        label: "API Access",
        value: podcastRuntime.credentialsValidated
          ? podcastRuntime.showCount
            ? `Verified (${podcastRuntime.showCount} show${podcastRuntime.showCount === 1 ? "" : "s"})`
            : "Verified"
          : "Not verified",
      },
      { label: "Publishing", value: publishDestinations.podcastEnabled ? "Enabled" : "Disabled" },
      {
        label: "Programmes",
        value: `${CAPTIVATE_PROGRAMME_FEED_COUNT} configured`,
      },
    ],
    [podcastRuntime, publishDestinations.podcastEnabled],
  );
  const podcastRuntimeBadge = useMemo(
    () => getPodcastRuntimeBadge(podcastRuntime),
    [podcastRuntime],
  );

  const captivateCredentialBanner = useMemo(() => {
    const { userIdEnv, apiKeyEnv } = podcastRuntime.credentialEnvKeys;

    if (!podcastRuntime.credentialsConfigured) {
      return {
        className: "border-blue-300/60 bg-blue-100/50 text-blue-700",
        message: (
          <>
            Add <span className="font-bold">{userIdEnv}</span> and <span className="font-bold">{apiKeyEnv}</span> to
            .env, then run Test.
          </>
        ),
      };
    }

    if (podcastRuntime.credentialsValidated) {
      return {
        className: "border-green-700/30 bg-green-700/10 text-green-800",
        message: podcastRuntime.validationMessage || (
          <>
            ✓ Captivate credentials verified
            {podcastRuntime.showCount
              ? ` — ${podcastRuntime.showCount} show${podcastRuntime.showCount === 1 ? "" : "s"} on account`
              : ""}
            . Episodes route to the matching programme below.
          </>
        ),
      };
    }

    return {
      className: "border-blue-300/60 bg-blue-100/50 text-blue-700",
      message: (
        <>
          ✓ <span className="font-bold">{userIdEnv}</span> and <span className="font-bold">{apiKeyEnv}</span> found in
          .env — run Test to verify API access.
        </>
      ),
    };
  }, [podcastRuntime]);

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
    persistPublishDestinationSettings(publishDestinations);
    setPodcastFeedTestState({
      status: "success",
      message: publishDestinations.podcastEnabled
        ? "Captivate publishing is enabled."
        : "Captivate publishing is disabled.",
    });
    toast.success("Captivate settings saved");
  };

  const testCloudDriveConfig = async () => {
    setCloudDriveTestState({ status: "idle", message: "Testing Dropbox credentials..." });

    const hasRequiredValues =
      cloudDriveConfig.provider.trim().length > 0 &&
      cloudDriveConfig.archiveFolder.trim().length > 0;

    if (!hasRequiredValues) {
      setCloudDriveTestState({
        status: "error",
        message: "Add provider and upload folder before testing.",
      });
      toast.error("Cloud Drive test failed");
      return;
    }

    if (!dropboxRuntime.configured) {
      setCloudDriveTestState({
        status: "error",
        message: "Add Dropbox credentials to .env (DROPBOX_APP_KEY, DROPBOX_APP_SECRET, DROPBOX_REFRESH_TOKEN).",
      });
      toast.error("Cloud Drive test failed");
      return;
    }

    try {
      const response = await fetch(getApiUrl("/api/test-dropbox-credentials"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ useEnv: true }),
      });

      const { payload, text } = await readJsonSafely(response);
      const result = payload as {
        success?: boolean;
        message?: string;
        accountInfo?: { name?: string };
      } | null;

      if (response.ok && result?.success) {
        setCloudDriveTestState({
          status: "success",
          message: `Dropbox credentials verified. Account: ${result.accountInfo?.name || 'Connected'}`,
        });
        toast.success("Cloud Drive test passed");
      } else {
        const message = getPublishWorkerErrorMessage({
          response,
          text: result?.message || text,
          fallback: "Dropbox authentication failed",
        });
        setCloudDriveTestState({
          status: "error",
          message,
        });
        toast.error("Cloud Drive test failed");
      }
    } catch (error) {
      setCloudDriveTestState({
        status: "error",
        message: "Unable to test Dropbox credentials. Check your connection.",
      });
      toast.error("Cloud Drive test failed");
    }
  };

  const testPodcastFeedConfig = async () => {
    if (!podcastRuntime.credentialsConfigured) {
      setPodcastFeedTestState({
        status: "error",
        message: `Add ${podcastRuntime.credentialEnvKeys.userIdEnv} and ${podcastRuntime.credentialEnvKeys.apiKeyEnv} to server env before live publishing.`,
      });
      toast.error("Podcast Feed server env missing");
      return;
    }

    try {
      const response = await fetch(getApiUrl("/api/publish-runtime?validate=1"));
      const { payload, text } = await readJsonSafely(response);

      if (!response.ok || !payload?.ok || !payload.captivate) {
        throw new Error(
          getPublishWorkerErrorMessage({
            response,
            text: String(payload?.error || text),
            fallback: "Unable to validate Captivate runtime.",
          }),
        );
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

      <Tabs defaultValue="cloud-drive" className="space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-2 rounded-2xl border border-border/50 bg-background/85 p-1.5 shadow-sm backdrop-blur-md">
          <TabsTrigger
            value="cloud-drive"
            className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-muted-foreground transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
          >
            <HardDrive className="h-4 w-4" />
            Cloud Drive
          </TabsTrigger>
          <TabsTrigger
            value="captivate"
            className="inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-muted-foreground transition-all data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm"
          >
            <Rss className="h-4 w-4" />
            Captivate
          </TabsTrigger>
        </TabsList>

        <TabsContent value="cloud-drive" className="mt-0">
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
            placeholder="Dropbox"
          />
          <ConfigField
            label="Upload Folder Path"
            value={cloudDriveConfig.archiveFolder}
            onChange={(value) => setCloudDriveConfig(current => ({ ...current, archiveFolder: value }))}
            placeholder="/iHilal"
          />
          <div className="sm:col-span-2 rounded-full border border-blue-300/60 bg-blue-100/50 px-4 py-2 text-[11px] text-blue-700 font-medium">
            {dropboxRuntime.configured
              ? dropboxRuntime.usesRefreshToken
                ? "✓ Dropbox refresh token loaded from .env — access tokens auto-renew on publish"
                : "✓ Dropbox static access token loaded from .env"
              : "Add DROPBOX_APP_KEY, DROPBOX_APP_SECRET, and DROPBOX_REFRESH_TOKEN to .env for auto-renewing uploads."}
          </div>
          <ConfigField
            label="Share URL (Optional — shared folder link)"
            value={cloudDriveConfig.shareUrl}
            onChange={(value) => setCloudDriveConfig(current => ({ ...current, shareUrl: value }))}
            placeholder="https://www.dropbox.com/scl/fo/..."
            fullWidth
          />
        </ConfigurationBlock>
        </TabsContent>

        <TabsContent value="captivate" className="mt-0">
        <ConfigurationBlock
          title="Captivate"
          subtitle="Add API credentials to .env and run Test. Programme feeds are listed below."
          icon={Rss}
          statusLabel="Captivate"
          enabled={publishDestinations.podcastEnabled}
          enabledLabel="Captivate On"
          onEnabledChange={(enabled) =>
            setPublishDestinations((current) => ({ ...current, podcastEnabled: enabled }))
          }
          summary={podcastFeedSummary}
          afterSummary={<CaptivateProgrammeList />}
          testState={podcastFeedTestState}
          onSave={savePodcastFeedConfig}
          onTest={testPodcastFeedConfig}
        >
          <div
            className={cn(
              "sm:col-span-2 flex flex-wrap items-center gap-2 rounded-full border px-4 py-2 text-[11px] font-medium",
              captivateCredentialBanner.className,
            )}
          >
            <span className={cn("inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold", podcastRuntimeBadge.className)}>
              {podcastRuntimeBadge.label}
            </span>
            <span>{captivateCredentialBanner.message}</span>
          </div>
        </ConfigurationBlock>
        </TabsContent>
      </Tabs>

        <div className={cn("mt-4 rounded-3xl border-2 border-red-500/25 bg-red-500/5 p-5 shadow-md backdrop-blur-xl", GLASS_BORDER)}>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h3 className="font-semibold text-foreground">Reset workspace</h3>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
                Clear all pipeline queues, published history, notifications, activity logs, and local publish job files.
                Dashboard counts return to zero. Source links, automation rules, and destination settings are kept.
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="shrink-0 rounded-xl border-red-600/35 bg-red-600/10 text-red-700 hover:bg-red-600/15 hover:text-red-800"
              onClick={() => {
                if (
                  !window.confirm(
                    "Reset the whole workspace? All queue items, published records, logs, and notifications will be cleared.",
                  )
                ) {
                  return;
                }

                void resetWorkspace().catch(() => {
                  toast.error("Reset failed", {
                    description: "Could not clear workspace data. Try again with the dev server running.",
                  });
                });
              }}
            >
              Reset workspace
            </Button>
          </div>
        </div>
    </div>
  );
};
