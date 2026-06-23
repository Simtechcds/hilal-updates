import { getCaptivateRuntimeStatus } from "./captivate/runtime.js";
import { executeLocalPublish } from "./local-publish-service.js";

export const runPublishBridge = async (payload) =>
  executeLocalPublish({
    reviewItemId: payload.reviewItemId,
    metadata: payload.metadata,
    audioUrl: payload.audioUrl,
    preparedAudioKey: payload.preparedAudioKey,
    destinations: payload.destinations,
    cloudDriveConfig: payload.cloudDriveConfig,
    podcastFeedConfig: payload.podcastFeedConfig,
  });

export const readPublishBridgeRuntime = async () => ({
  captivate: await getCaptivateRuntimeStatus(),
});
