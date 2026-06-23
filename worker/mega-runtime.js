/**
 * MEGA Runtime Configuration
 * Reads MEGA credentials from environment variables
 */

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables (.env.local overrides .env)
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env.local') });

/**
 * Get MEGA configuration from environment variables
 * @returns {Object} MEGA configuration
 */
export function getMegaRuntimeConfig() {
  return {
    email: process.env.MEGA_EMAIL || '',
    password: process.env.MEGA_PASSWORD || '',
    uploadFolder: process.env.MEGA_UPLOAD_FOLDER || '/Masjid Audio Archive',
    shareUrl: process.env.MEGA_SHARE_URL || '',
    configured: Boolean(process.env.MEGA_EMAIL && process.env.MEGA_PASSWORD),
  };
}

/**
 * Validate MEGA runtime configuration
 * @returns {Object} Validation result
 */
export function validateMegaRuntime() {
  const config = getMegaRuntimeConfig();
  
  if (!config.configured) {
    return {
      configured: false,
      valid: false,
      message: 'MEGA credentials not found in .env or .env.local',
    };
  }

  return {
    configured: true,
    valid: true,
    email: config.email,
    uploadFolder: config.uploadFolder,
    shareUrl: config.shareUrl,
    message: 'MEGA credentials loaded from environment',
  };
}
