/**
 * Dropbox Upload Service
 * Handles uploading audio files to Dropbox cloud storage
 */

import fs from 'fs/promises';
import path from 'path';
import { AUDIO_FETCH_TIMEOUT_MS, fetchWithTimeout, withRetry } from './http.js';

const DROPBOX_UPLOAD_URL = 'https://content.dropboxapi.com/2/files/upload';
const DROPBOX_SHARE_URL = 'https://api.dropboxapi.com/2/sharing/create_shared_link_with_settings';
const DROPBOX_ACCOUNT_URL = 'https://api.dropboxapi.com/2/users/get_current_account';
const DROPBOX_CREATE_FOLDER_URL = 'https://api.dropboxapi.com/2/files/create_folder_v2';
const DROPBOX_GET_METADATA_URL = 'https://api.dropboxapi.com/2/files/get_metadata';

/**
 * Dropbox rejects paths with leading/trailing whitespace in any segment
 * (`path/malformed_path`), which is easy to introduce via env vars such as
 * `DROPBOX_UPLOAD_FOLDER_KHATANI="/Khatani "`.
 */
export function normalizeDropboxFolderPath(folder) {
  const segments = String(folder ?? "")
    .split('/')
    .map((segment) => segment.trim())
    .filter(Boolean);

  return segments.length > 0 ? `/${segments.join('/')}` : '';
}

async function ensureDropboxFolder({ accessToken, targetFolder }) {
  if (!targetFolder || targetFolder === "/") {
    return;
  }

  const metadataResponse = await fetchWithTimeout(DROPBOX_GET_METADATA_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      path: targetFolder,
    }),
  });

  if (metadataResponse.ok) {
    return;
  }

  if (metadataResponse.status !== 409) {
    const metadataError = await metadataResponse.text();
    throw new Error(`Dropbox folder lookup failed (${metadataResponse.status}): ${metadataError}`);
  }

  const createFolderResponse = await fetchWithTimeout(DROPBOX_CREATE_FOLDER_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      path: targetFolder,
      autorename: false,
    }),
  });

  if (!createFolderResponse.ok) {
    const createFolderError = await createFolderResponse.text();
    throw new Error(`Dropbox folder creation failed (${createFolderResponse.status}): ${createFolderError}`);
  }
}

export async function deleteDropboxFile({ accessToken, targetFolder, fileName }) {
  const normalizedFolder = normalizeDropboxFolderPath(targetFolder);
  const dropboxPath = `${normalizedFolder}/${String(fileName).trim()}`.replace(/\/+/g, "/");
  const response = await fetchWithTimeout("https://api.dropboxapi.com/2/files/delete_v2", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ path: dropboxPath }),
  });
  if (!response.ok) {
    console.warn(`[Dropbox] Old file was left in place (${response.status}).`);
  }
}

/**
 * Upload a file to Dropbox
 */
export async function uploadToDropbox({ audioFilePath, accessToken, targetFolder, fileName, mode = "add" }) {
  try {
    console.log(`[Dropbox Upload] Starting upload: ${fileName}`);

    const fileBuffer = await fs.readFile(audioFilePath);
    const fileSize = fileBuffer.length;
    const normalizedFolder = normalizeDropboxFolderPath(targetFolder);
    const dropboxPath = `${normalizedFolder}/${String(fileName).trim()}`.replace(/\/+/g, '/');

    console.log(`[Dropbox Upload] File size: ${(fileSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`[Dropbox Upload] Target path: ${dropboxPath}`);

    await ensureDropboxFolder({ accessToken, targetFolder: normalizedFolder });

    // Upload file (with retry for transient network failures)
    const uploadResult = await withRetry(
      async () => {
        const uploadResponse = await fetchWithTimeout(
          DROPBOX_UPLOAD_URL,
          {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Dropbox-API-Arg': JSON.stringify({
                path: dropboxPath,
                mode: mode === "overwrite" ? "overwrite" : "add",
                autorename: mode !== "overwrite",
                mute: false,
              }),
              'Content-Type': 'application/octet-stream',
            },
            body: fileBuffer,
          },
          AUDIO_FETCH_TIMEOUT_MS,
        );

        if (!uploadResponse.ok) {
          const errorBody = await uploadResponse.text();
          throw new Error(`Dropbox upload failed (${uploadResponse.status}): ${errorBody}`);
        }

        return await uploadResponse.json();
      },
      { retries: 2, delayMs: 5_000, label: `Dropbox upload of ${fileName}` },
    );
    console.log('[Dropbox Upload] Upload complete');

    // Create shared link
    let fileShareLink = null;
    try {
      const shareResponse = await fetchWithTimeout(DROPBOX_SHARE_URL, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          path: uploadResult.path_display,
          settings: { requested_visibility: 'public' },
        }),
      });

      if (shareResponse.ok) {
        const shareResult = await shareResponse.json();
        fileShareLink = shareResult.url;
      } else if (shareResponse.status === 409) {
        // Shared link already exists — retrieve the existing one
        try {
          const listLinksResponse = await fetchWithTimeout(
            'https://api.dropboxapi.com/2/sharing/list_shared_links',
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                path: uploadResult.path_display,
                direct_only: true,
              }),
            },
          );
          if (listLinksResponse.ok) {
            const listResult = await listLinksResponse.json();
            fileShareLink = listResult.links?.[0]?.url || null;
          }
        } catch (listErr) {
          console.warn('[Dropbox Upload] Could not retrieve existing shared link:', listErr.message);
        }
      }
    } catch (err) {
      console.warn('[Dropbox Upload] Could not create shared link:', err.message);
    }

    return {
      success: true,
      fileName: uploadResult.name,
      fileSize: uploadResult.size ?? fileSize,  // upload response rarely has .size; use the buffer size we already know
      fileShareLink,
      folderShareLink: null,
      uploadedAt: new Date().toISOString(),
      targetFolder: normalizedFolder,
      locationVerified: true,
    };
  } catch (error) {
    console.error('[Dropbox Upload] Error:', error);
    throw new Error(`Dropbox upload failed: ${error.message}`);
  }
}

/**
 * Test Dropbox credentials
 */
export async function testDropboxCredentials(accessToken) {
  try {
    const response = await fetchWithTimeout(DROPBOX_ACCOUNT_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Authentication failed (${response.status}): ${errorBody}`);
    }

    const account = await response.json();

    return {
      success: true,
      message: 'Dropbox credentials are valid',
      accountInfo: {
        email: account.email,
        name: account.name?.display_name || 'Unknown',
        available: true,
      },
    };
  } catch (error) {
    return {
      success: false,
      message: `Dropbox authentication failed: ${error.message}`,
    };
  }
}
