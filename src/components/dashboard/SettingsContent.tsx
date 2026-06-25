import { useEffect, useMemo, useState } from "react";
import { HardDrive, Rss } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/sonner";
import { cn } from "@/lib/utils";
import { GLASS_BORDER } from "@/lib/constants";
import { apiFetch } from "@/lib/api-client";
import { getPublishWorkerErrorMessage, LOCAL_PUBLISH_WORKER_MESSAGE, readJsonSafely } from "@/lib/publish-worker";
import {
  defaultCloudDriveConfig,
  PUBLISH_CONFIG_STORAGE_KEYS,
  persistStoredPublishConfig,
  type CloudDriveConfig,
} from "@/lib/publish-config";
import {
  defaultPublishDestinationSettings,
  persistPublishDestinationSettings,
  type PublishDestinationSettings,
} from "@/lib/publish-destinations";
import { resetWorkspace } from "@/lib/reset-workspace";
import { CAPTIVATE_PROGRAMME_FEED_COUNT } from "@/lib/captivate-feeds";
import {
  CaptivateProgrammeList,
  ConfigField,
  ConfigurationBlock,
  createIdleTestState,
  getPodcastRuntimeBadge,
  type DropboxRuntimeState,
  type PodcastRuntimeState,
  type SummaryItem,
  type TestState,
} from "./SettingsContent.shared";

type SettingsContentProps = {
  initialCloudDriveConfig?: CloudDriveConfig;
  initialPublishDestinations?: PublishDestinationSettings;
};

export const SettingsContent = ({
  initialCloudDriveConfig = defaultCloudDriveConfig,
  initialPublishDestinations = defaultPublishDestinationSettings,
}: SettingsContentProps = {}) => {
  const [cloudDriveConfig, setCloudDriveConfig] = useState<CloudDriveConfig>(initialCloudDriveConfig);
  const [publishDestinations, setPublishDestinations] = useState<PublishDestinationSettings>(
    initialPublishDestinations,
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
    setCloudDriveConfig(initialCloudDriveConfig);
  }, [initialCloudDriveConfig]);

  useEffect(() => {
    setPublishDestinations(initialPublishDestinations);
  }, [initialPublishDestinations]);

  useEffect(() => {
    apiFetch("/api/publish-runtime")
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
            const dropbox = payload.dropbox as DropboxRuntimeState & {
              configured?: boolean;
              uploadFolder?: string;
              shareUrl?: string;
            };
            setDropboxRuntime(dropbox);
            // Pre-fill form with .env values if available
            if (dropbox.configured) {
              setCloudDriveConfig(current => ({
                ...current,
                archiveFolder: dropbox.uploadFolder || current.archiveFolder,
                shareUrl: dropbox.shareUrl || current.shareUrl,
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
      const response = await apiFetch("/api/test-dropbox-credentials", {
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
      const response = await apiFetch("/api/publish-runtime?validate=1");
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
