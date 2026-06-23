import path from "node:path";
import { pathToFileURL } from "node:url";
import { publishToCaptivate } from "./publisher.js";
import { resolvePublishingRoute } from "./routing.js";
import { readCaptivateRuntime } from "./runtime.js";
import {
  getOutputResultPath,
  getTimestamp,
  readJson,
  resolveFromRoot,
  writeJson,
} from "./shared.js";

const args = process.argv.slice(2);
const live = args.includes("--live");
const jobArg = args.find((value) => value.startsWith("--job="));
const configArg = args.find((value) => value.startsWith("--config="));

const configPath = configArg
  ? resolveFromRoot(configArg.slice("--config=".length))
  : resolveFromRoot("config", "captivate-publishing.json");

const jobPath = jobArg
  ? resolveFromRoot(jobArg.slice("--job=".length))
  : resolveFromRoot("data", "publish-jobs", "example-approved-audio.json");

const redactPublishRequest = (request) => {
  if (!request || typeof request !== "object") {
    return request;
  }
  const { authentication, ...rest } = request;
  if (!authentication) {
    return rest;
  }
  return {
    ...rest,
    authentication: {
      userId: authentication.userId,
      apiKey: authentication.apiKey ? "[redacted]" : undefined,
    },
  };
};

const createResultPayload = ({ job, route, publishResult, config, jobFilePath }) => ({
  jobId: job.jobId,
  status: publishResult.mode === "live" ? "published" : "dry-run",
  publishedAt: publishResult.response.publishedAt,
  provider: config.provider,
  feedUrl: route.feedUrl,
  routeId: route.routeId,
  matchedBy: route.matchedBy,
  sourceJobFile: path.relative(resolveFromRoot(), jobFilePath).replaceAll("\\", "/"),
  episode: {
    providerEpisodeId: publishResult.response.providerEpisodeId,
    title: job.metadata.title,
    audioUrl: job.sourceItem.audioUrl,
    artworkUrl: route.artwork ?? job.metadata.thumbnail ?? config.artwork?.fallback,
  },
  tagging: {
    title: job.metadata.title,
    artist: job.metadata.artist,
    album: job.metadata.album,
    category: job.metadata.category,
    year: job.metadata.year,
    genre: job.metadata.genre,
    thumbnail: route.artwork ?? job.metadata.thumbnail ?? config.artwork?.fallback,
  },
  publishRequest: redactPublishRequest(publishResult.request),
  updatedAt: getTimestamp(),
});

export const runPublishJob = async ({
  jobPath,
  configPath = resolveFromRoot("config", "captivate-publishing.json"),
  live = false,
}) => {
  const [runtime, job] = await Promise.all([readCaptivateRuntime(configPath), readJson(jobPath)]);
  const { config, credentials, showIdMap, livePublishReady } = runtime;

  if (!config.enabled) {
    throw new Error("Captivate publishing is disabled in config.");
  }

  const route = resolvePublishingRoute({ config, metadata: job.metadata });
  const publishResult = await publishToCaptivate({
    job,
    config,
    route,
    credentials,
    showIdMap,
    live: live && livePublishReady,
  });

  const resultPayload = createResultPayload({
    job,
    route,
    publishResult,
    config,
    jobFilePath: jobPath,
  });

  const resultPath = getOutputResultPath(job.jobId);
  await writeJson(resultPath, resultPayload);

  return {
    mode: publishResult.mode,
    jobId: job.jobId,
    routeId: route.routeId,
    feedUrl: route.feedUrl,
    resultPath,
    resultPayload,
  };
};

const run = async () => {
  const summary = await runPublishJob({ jobPath, configPath, live });
  console.log(
    JSON.stringify(
      {
        ok: true,
        mode: summary.mode,
        jobId: summary.jobId,
        routeId: summary.routeId,
        feedUrl: summary.feedUrl,
        resultPath: path.relative(resolveFromRoot(), summary.resultPath).replaceAll("\\", "/"),
      },
      null,
      2,
    ),
  );
};

const isDirectRun = process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;

if (isDirectRun) {
  run().catch((error) => {
    console.error(
      JSON.stringify(
        {
          ok: false,
          error: error instanceof Error ? error.message : String(error),
        },
        null,
        2,
      ),
    );
    process.exitCode = 1;
  });
}
