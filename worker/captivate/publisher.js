import { createProviderEpisodeId, getTimestamp } from "./shared.js";

const buildPayload = ({ job, config, route, credentials }) => ({
  provider: config.provider,
  authentication: {
    userId: credentials.userId,
    apiKey: credentials.apiKey,
  },
  feedUrl: route.feedUrl,
  defaults: config.defaults,
  sourceItem: job.sourceItem,
  metadata: {
    ...job.metadata,
    thumbnail: route.artwork ?? job.metadata.thumbnail ?? config.artwork?.fallback,
  },
  publishing: job.publishing,
});

const publishDryRun = ({ job, config, route, credentials }) => ({
  mode: "dry-run",
  request: buildPayload({ job, config, route, credentials }),
  response: {
    providerEpisodeId: createProviderEpisodeId(job.jobId),
    publishedAt: getTimestamp(),
    status: "simulated",
  },
});

const publishLive = async ({ job, config, route, credentials }) => {
  const apiBaseUrl = process.env.CAPTIVATE_API_BASE_URL;
  const publishPath = process.env.CAPTIVATE_EPISODE_CREATE_PATH ?? "/episodes";

  if (!apiBaseUrl) {
    throw new Error("CAPTIVATE_API_BASE_URL is required for live publishing.");
  }

  const payload = buildPayload({ job, config, route, credentials });
  const response = await fetch(new URL(publishPath, apiBaseUrl), {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-captivate-user-id": credentials.userId,
      "x-captivate-api-key": credentials.apiKey,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Captivate publish failed (${response.status}): ${text}`);
  }

  const data = await response.json();

  return {
    mode: "live",
    request: payload,
    response: {
      providerEpisodeId: data.providerEpisodeId ?? data.id ?? createProviderEpisodeId(job.jobId),
      publishedAt: data.publishedAt ?? getTimestamp(),
      status: data.status ?? "published",
      raw: data,
    },
  };
};

export const publishToCaptivate = async ({ job, config, route, credentials, live }) =>
  live
    ? publishLive({ job, config, route, credentials })
    : publishDryRun({ job, config, route, credentials });
