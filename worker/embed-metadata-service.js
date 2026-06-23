import NodeID3 from 'node-id3';
import sharp from 'sharp';
import { parseBuffer } from 'music-metadata';
import { stripAllId3Tags } from './strip-id3-tags.js';

/**
 * Detects the actual bitrate of an MP3 audio file
 * @param {Buffer} audioBuffer - The audio file buffer
 * @returns {Promise<number>} - Bitrate in kbps
 */
export async function detectAudioBitrate(audioBuffer) {
  try {
    const metadata = await parseBuffer(audioBuffer, 'audio/mpeg');
    const bitrate = metadata.format.bitrate;
    
    if (bitrate) {
      // Convert from bps to kbps and round
      return Math.round(bitrate / 1000);
    }
    
    return null;
  } catch (error) {
    console.warn('Failed to detect audio bitrate:', error);
    return null;
  }
}

/**
 * Embeds ID3 metadata and artwork into an MP3 audio file
 * @param {Buffer} audioBuffer - The original audio file buffer
 * @param {Object} metadata - Metadata to embed
 * @param {Buffer} [artworkBuffer] - Optional artwork image buffer
 * @returns {Promise<Object>} - Object with tagged audio buffer and detected bitrate
 */
export async function embedMetadataIntoAudio(audioBuffer, metadata, artworkBuffer) {
  try {
    // Detect actual bitrate before modifying the file
    const detectedBitrate = await detectAudioBitrate(audioBuffer);
    
    // Prepare ID3 tags
    const tags = {
      title: metadata.title || 'Unknown Title',
      artist: metadata.artist || 'Unknown Artist',
      album: metadata.album || 'Unknown Album',
      year: metadata.year || new Date().getFullYear().toString(),
      genre: metadata.genre || 'Lecture',
      comment: {
        language: 'eng',
        text: metadata.category ? `Category: ${metadata.category}` : '',
      },
    };

    // If artwork is provided, convert it to JPEG and embed it
    if (artworkBuffer) {
      try {
        // Convert artwork to JPEG format (ID3v2 prefers JPEG)
        const jpegBuffer = await sharp(artworkBuffer)
          .resize(600, 600, { fit: 'cover' })
          .jpeg({ quality: 90 })
          .toBuffer();

        tags.image = {
          mime: 'image/jpeg',
          type: {
            id: 3, // Front cover
            name: 'front cover',
          },
          description: 'Cover',
          imageBuffer: jpegBuffer,
        };
      } catch (artworkError) {
        console.warn('Failed to process artwork:', artworkError);
        // Continue without artwork if processing fails
      }
    }

    // Write ID3 tags to the audio buffer
    if (!audioBuffer || audioBuffer.length < 256) {
      throw new Error("Audio file is empty or too small to tag.");
    }

    const cleanAudioBuffer = stripAllId3Tags(audioBuffer);
    const taggedAudioBuffer = NodeID3.write(tags, cleanAudioBuffer);

    if (!Buffer.isBuffer(taggedAudioBuffer)) {
      throw taggedAudioBuffer instanceof Error
        ? taggedAudioBuffer
        : new Error("Failed to write ID3 tags to audio file");
    }

    return {
      audioBuffer: taggedAudioBuffer,
      bitrate: detectedBitrate,
    };
  } catch (error) {
    console.error('Error embedding metadata:', error);
    throw new Error(`Failed to embed metadata: ${error.message}`);
  }
}
