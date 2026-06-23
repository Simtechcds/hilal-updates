export const PIPELINE_STEPS = [
  { id: "artwork", label: "Loading artwork" },
  { id: "extract", label: "Extracting source audio" },
  { id: "transcode", label: "Transcoding to 64kbps stereo" },
  { id: "metadata", label: "Embedding ID3 metadata" },
  { id: "download", label: "Preparing download" },
];

/**
 * @param {import("http").ServerResponse} res
 * @param {{ step: string; status?: string; message?: string; percent?: number }} event
 */
export const writePipelineProgress = (res, event) => {
  if (res.writableEnded) {
    return;
  }

  res.write(`PROGRESS:${JSON.stringify(event)}\n`);
};

export const beginProgressStream = (res) => {
  res.statusCode = 200;
  res.setHeader("Content-Type", "application/vnd.hilal.audio-progress");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Connection", "keep-alive");
};

export const endProgressStreamWithAudio = (res, audioBuffer) => {
  res.write("BINARY:\n");
  res.end(audioBuffer);
};

export const endProgressStreamWithError = (res, error) => {
  if (!res.headersSent) {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify({
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    return;
  }

  res.write(
    `PROGRESS:${JSON.stringify({
      step: "error",
      status: "error",
      message: error instanceof Error ? error.message : String(error),
      percent: 0,
    })}\n`,
  );
  res.end();
};
