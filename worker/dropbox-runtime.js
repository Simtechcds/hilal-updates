/**
 * Dropbox Runtime Configuration
 * Reads Dropbox credentials from environment variables
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

/**
 * Get Dropbox configuration from environment variables
 */
export function getDropboxRuntimeConfig() {
  return {
    accessToken: process.env.DROPBOX_ACCESS_TOKEN || '',
    uploadFolder: process.env.DROPBOX_UPLOAD_FOLDER || '/Masjid Audio Archive',
    shareUrl: process.env.DROPBOX_SHARE_URL || '',
    configured: Boolean(process.env.DROPBOX_ACCESS_TOKEN),
  };
}

/**
 * Validate Dropbox runtime configuration
 */
export function validateDropboxRuntime() {
  const config = getDropboxRuntimeConfig();

  if (!config.configured) {
    return {
      configured: false,
      valid: false,
      message: 'Dropbox access token not found in .env.local file',
    };
  }

  return {
    configured: true,
    valid: true,
    uploadFolder: config.uploadFolder,
    shareUrl: config.shareUrl,
    message: 'Dropbox access token configured',
  };
}
