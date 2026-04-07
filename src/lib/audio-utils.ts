/**
 * Audio utility functions
 */

/**
 * Detects the bitrate of an audio file from its URL
 * @param audioUrl - URL of the audio file
 * @returns Promise<string> - Bitrate in format "64kbps" or "Unknown"
 */
export async function detectAudioBitrate(audioUrl: string): Promise<string> {
  try {
    // Fetch a small portion of the audio file (first 64KB should be enough for MP3 header)
    const response = await fetch(audioUrl, {
      headers: {
        'Range': 'bytes=0-65535'
      }
    });

    if (!response.ok) {
      console.warn('Failed to fetch audio for bitrate detection');
      return 'Unknown';
    }

    const arrayBuffer = await response.arrayBuffer();
    const dataView = new DataView(arrayBuffer);

    // Look for MP3 frame header (starts with 0xFF 0xFB or 0xFF 0xFA)
    for (let i = 0; i < dataView.byteLength - 4; i++) {
      const byte1 = dataView.getUint8(i);
      const byte2 = dataView.getUint8(i + 1);

      // Check for MP3 sync word (11 bits set to 1)
      if (byte1 === 0xFF && (byte2 & 0xE0) === 0xE0) {
        // Extract bitrate index from the frame header
        const byte3 = dataView.getUint8(i + 2);
        const bitrateIndex = (byte3 >> 4) & 0x0F;
        const versionBits = (byte2 >> 3) & 0x03;
        const layerBits = (byte2 >> 1) & 0x03;

        // MPEG Version 1, Layer III bitrate table
        const bitrates = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];

        if (bitrateIndex > 0 && bitrateIndex < 15) {
          const bitrate = bitrates[bitrateIndex];
          return `${bitrate}kbps`;
        }
      }
    }

    return 'Unknown';
  } catch (error) {
    console.error('Error detecting audio bitrate:', error);
    return 'Unknown';
  }
}

/**
 * Format file size in human-readable format
 * @param bytes - File size in bytes
 * @returns Formatted string like "2.5 MB"
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
}
