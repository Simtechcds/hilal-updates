import { AUDIO_OUTPUT_BITRATE_KBPS } from "./audio-output-config.js";
import { embedMetadataIntoAudio } from "./embed-metadata-service.js";
import { transcodeAudioBuffer } from "./transcode-audio.js";

/**
 * Standard pipeline: transcode → embed ID3 tags + artwork.
 * @param {Buffer} audioBuffer
 * @param {Object} metadata
 * @param {Buffer} [artworkBuffer]
 */
export async function prepareAudioForOutput(audioBuffer, metadata, artworkBuffer) {
  const transcodedBuffer = await transcodeAudioBuffer(audioBuffer);
  const result = await embedMetadataIntoAudio(transcodedBuffer, metadata, artworkBuffer);

  return {
    ...result,
    bitrate: AUDIO_OUTPUT_BITRATE_KBPS,
  };
}
