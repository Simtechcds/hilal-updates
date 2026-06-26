/**
 * MEGA Drive Upload Service
 * Handles uploading audio files to MEGA cloud storage
 */

import { Storage } from 'megajs';
import fs from 'fs/promises';
import path from 'path';
import { getAuthenticatedStorage } from './mega-auth.js';
import { megaQueue } from './mega-queue.js';

/**
 * Upload a file to MEGA Drive
 * @param {Object} options - Upload options
 * @param {string} options.audioFilePath - Local path to the audio file
 * @param {string} options.email - MEGA account email (ignored, using cached auth)
 * @param {string} options.password - MEGA account password (ignored, using cached auth)
 * @param {string} options.targetFolder - Target folder path in MEGA (e.g., "/Masjid Audio Archive")
 * @param {string} options.fileName - Name for the uploaded file
 * @param {string} options.expectedShareUrl - Expected share URL to verify upload location (optional)
 * @returns {Promise<Object>} Upload result with file URL and details
 */
export async function uploadToMega({ audioFilePath, email, password, targetFolder, fileName, expectedShareUrl }) {
  return megaQueue.add(async () => {
    try {
      console.log(`[MEGA Upload] Starting upload: ${fileName}`);
      
      // Use cached authenticated session instead of re-logging in
      const storage = await getAuthenticatedStorage();
      if (!storage) {
        throw new Error('MEGA credentials are not configured or login failed');
      }

      console.log('[MEGA Upload] Using cached MEGA session');

    // Find or create the target folder
    let targetFolderNode = storage.root;
    
    if (targetFolder && targetFolder !== '/') {
      const folderParts = targetFolder.split('/').filter(Boolean);
      
      for (const folderName of folderParts) {
        // Try to find existing folder
        let found = false;
        for (const child of targetFolderNode.children || []) {
          if (child.name === folderName && child.directory) {
            targetFolderNode = child;
            found = true;
            break;
          }
        }
        
        // Create folder if it doesn't exist
        if (!found) {
          console.log(`[MEGA Upload] Creating folder: ${folderName}`);
          targetFolderNode = await targetFolderNode.mkdir(folderName);
        }
      }
    }

    console.log(`[MEGA Upload] Target folder: ${targetFolderNode.name || 'root'}`);

    // Get folder share link to verify location
    const folderShareLink = await targetFolderNode.link();
    console.log(`[MEGA Upload] Folder share link: ${folderShareLink}`);

    // Verify folder location matches expected share URL if provided
    if (expectedShareUrl && expectedShareUrl.trim()) {
      const normalizeUrl = (url) => url.replace(/\/$/, '').toLowerCase();
      const expectedNormalized = normalizeUrl(expectedShareUrl);
      const actualNormalized = normalizeUrl(folderShareLink);
      
      if (expectedNormalized !== actualNormalized) {
        console.warn(`[MEGA Upload] Warning: Folder location mismatch!`);
        console.warn(`[MEGA Upload] Expected: ${expectedShareUrl}`);
        console.warn(`[MEGA Upload] Actual: ${folderShareLink}`);
      } else {
        console.log(`[MEGA Upload] ✓ Folder location verified`);
      }
    }

    // Read the file
    const fileBuffer = await fs.readFile(audioFilePath);
    const fileSize = fileBuffer.length;
    
    console.log(`[MEGA Upload] File size: ${(fileSize / 1024 / 1024).toFixed(2)} MB`);

    // Upload the file
    console.log('[MEGA Upload] Uploading file...');
    const uploadedFile = await targetFolderNode.upload({
      name: fileName,
      size: fileSize,
    }, fileBuffer).complete;

    console.log('[MEGA Upload] Upload complete');

    // Get the file's share link
    const fileShareLink = await uploadedFile.link();
    
    return {
      success: true,
      fileName: uploadedFile.name,
      fileSize: fileSize,
      fileShareLink: fileShareLink,
      folderShareLink: folderShareLink,
      uploadedAt: new Date().toISOString(),
      targetFolder: targetFolder,
      locationVerified: expectedShareUrl ? folderShareLink.toLowerCase() === expectedShareUrl.toLowerCase() : null,
    };

  } catch (error) {
      console.error('[MEGA Upload] Error:', error);
      throw new Error(`MEGA upload failed: ${error.message}`);
    }
  });
}

/**
 * Test MEGA credentials
 * @param {string} email - MEGA account email
 * @param {string} password - MEGA account password
 * @returns {Promise<Object>} Test result with account info
 */
export async function testMegaCredentials(email, password) {
  try {
    const storage = await new Storage({
      email,
      password,
    }).ready;

    const accountInfo = {
      email: storage.email,
      name: storage.name || 'Unknown',
      available: true,
    };

    return {
      success: true,
      message: 'MEGA credentials are valid',
      accountInfo,
    };

  } catch (error) {
    return {
      success: false,
      message: `MEGA authentication failed: ${error.message}`,
    };
  }
}
