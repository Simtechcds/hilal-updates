import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import ffmpeg from "fluent-ffmpeg";
import ffmpegStatic from "ffmpeg-static";
import {
  AUDIO_OUTPUT_BITRATE_KBPS,
  AUDIO_OUTPUT_CHANNELS,
  AUDIO_OUTPUT_SAMPLE_RATE,
} from "./audio-output-config.js";

if (ffmpegStatic) {
  ffmpeg.setFfmpegPath(ffmpegStatic);
}

/**
 * Re-encode an MP3 buffer to 64 kbps stereo @ 44.1 kHz (libmp3lame).
 * @param {Buffer} audioBuffer
 * @param {{ bitrateKbps?: number; sampleRate?: number; channels?: number }} [options]
 * @returns {Promise<Buffer>}
 */
export async function transcodeAudioBuffer(
  audioBuffer,
  {
    bitrateKbps = AUDIO_OUTPUT_BITRATE_KBPS,
    sampleRate = AUDIO_OUTPUT_SAMPLE_RATE,
    channels = AUDIO_OUTPUT_CHANNELS,
    onProgress,
  } = {},
) {
  if (!ffmpegStatic) {
    throw new Error(
      "FFmpeg binary not found. Reinstall dependencies (ffmpeg-static) or install FFmpeg on your system.",
    );
  }

  if (!audioBuffer || audioBuffer.length < 256) {
    throw new Error("Audio file is empty or too small to transcode.");
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "hilal-audio-"));
  const inputPath = path.join(tempDir, `${randomUUID()}-in.mp3`);
  const outputPath = path.join(tempDir, `${randomUUID()}-out.mp3`);

  try {
    await fs.writeFile(inputPath, audioBuffer);

    await new Promise((resolve, reject) => {
      ffmpeg(inputPath)
        .audioCodec("libmp3lame")
        .audioBitrate(`${bitrateKbps}k`)
        .audioFrequency(sampleRate)
        .audioChannels(channels)
        .format("mp3")
        .outputOptions(["-map_metadata", "-1", "-write_id3v1", "0"])
        .on("progress", (progress) => {
          if (!onProgress || !Number.isFinite(progress.percent)) {
            return;
          }

          onProgress({
            step: "transcode",
            status: "active",
            message: `Transcoding to ${bitrateKbps}kbps stereo @ ${sampleRate}Hz… ${Math.round(progress.percent)}%`,
            percent: 45 + Math.min(30, progress.percent * 0.3),
          });
        })
        .on("end", () => resolve())
        .on("error", (error) => reject(error))
        .save(outputPath);
    });

    const outputBuffer = await fs.readFile(outputPath);

    if (!outputBuffer || outputBuffer.length < 256) {
      throw new Error("Transcoding produced an empty output file.");
    }

    return outputBuffer;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}
