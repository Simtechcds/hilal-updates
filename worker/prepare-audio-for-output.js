import { AUDIO_OUTPUT_BITRATE_KBPS } from "./audio-output-config.js";
import { embedMetadataIntoAudio } from "./embed-metadata-service.js";
import { transcodeAudioBuffer } from "./transcode-audio.js";

/**
 * Standard pipeline: transcode → embed ID3 tags + artwork.
 * @param {Buffer} audioBuffer
 * @param {Object} metadata
 * @param {Buffer} [artworkBuffer]
 * @param {{ onProgress?: (event: { step: string; status?: string; message?: string; percent?: number }) => void }} [options]
 */
export async function prepareAudioForOutput(audioBuffer, metadata, artworkBuffer, { onProgress } = {}) {
  onProgress?.({
    step: "transcode",
    status: "active",
    message: `Transcoding to ${AUDIO_OUTPUT_BITRATE_KBPS}kbps stereo @ 44.1kHz…`,
    percent: 45,
  });

  const transcodedBuffer = await transcodeAudioBuffer(audioBuffer, { onProgress });

  onProgress?.({
    step: "transcode",
    status: "done",
    message: "Transcode complete.",
    percent: 75,
  });

  onProgress?.({
    step: "metadata",
    status: "active",
    message: "Embedding title, artist, album, year, genre, and artwork into ID3 tags…",
    percent: 80,
  });

  const result = await embedMetadataIntoAudio(transcodedBuffer, metadata, artworkBuffer);

  onProgress?.({
    step: "metadata",
    status: "done",
    message: "ID3 metadata and artwork embedded.",
    percent: 92,
  });

  return {
    ...result,
    bitrate: AUDIO_OUTPUT_BITRATE_KBPS,
  };
}
