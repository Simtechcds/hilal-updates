# MEGA Upload Issue - User Blocked Error

## Problem
MEGA returned the error: `EBLOCKED (-16): User blocked`

This meant the MEGA account had been temporarily blocked by MEGA's security system.

## Why This Happened

1. **Too Many Login Attempts** - The backend was previously initiating a brand-new login (sending email and password) every single time it processed or uploaded a file.
2. **Rate Limiting** - When doing batch operations, this caused dozens of logins in a short period, exceeding MEGA's API rate limits and triggering their bot protection.

## Implemented Solutions (As of June 2026)

To permanently resolve this issue, the following architectural changes were made:

### 1. Memory-Cached Session (`worker/mega-auth.js`)
The `mega-upload-service.js` was refactored to use `getAuthenticatedStorage()`. 
- **How it works:** The app now logs into MEGA **exactly once** when the server starts. It stores the cryptographic session token in memory.
- **Result:** No matter how many files are uploaded or repaired, the app never sends the password again or hits the login endpoint, mathematically preventing the "Too Many Logins" block.

### 2. Upload Throttling Queue (`worker/mega-queue.js`)
A centralized queue system was added for all MEGA repair and upload operations.
- **How it works:** All requests are pushed into a sequential queue.
- **Result:** Only 1 operation happens at a time, and the queue enforces a mandatory **10-second delay** between operations to keep MEGA's rate-limiter happy during bulk tasks.

## Troubleshooting (If it happens again)

If you still see an `EBLOCKED` error despite these fixes:

1. **Wait 30-60 Minutes**
   - MEGA blocks are usually temporary. Since the app is no longer spamming the API, the block will lift automatically and should not return.

2. **Verify Your MEGA Account**
   - Log into https://mega.nz in your browser.
   - Check if there's a verification email or if your account has exceeded storage/bandwidth limits.

3. **Use Alternative Cloud Storage**
   - If MEGA proves completely unreliable, consider using Dropbox or Google Drive. (Note: A new scanner module would need to be written to use Google Drive as a source).

## Testing After Fix

1. Go to Settings → Cloud Drive.
2. Click "Test" to verify credentials.
3. Try repairing or publishing an audio file.
4. Check the backend logs (`npm run dev`) to confirm that `[MegaQueue] Waiting 10 seconds before next task...` appears during batch operations.
