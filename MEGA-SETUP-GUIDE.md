# MEGA Drive Cloud Backup Setup Guide

## Features Implemented

### 1. Password Visibility Toggle
- Click the eye icon next to the password field to show/hide your password
- Helps verify you typed the password correctly

### 2. Secure Credential Storage (.env file)
- MEGA credentials are stored in `.env.local` file (not in browser localStorage)
- This keeps your credentials secure and out of version control
- The system automatically uses .env credentials when available

### 3. Upload Location Verification
- System verifies uploaded files are in the correct MEGA folder
- Compares the actual folder location with your expected Share URL
- Logs warnings if there's a mismatch

## Setup Instructions

### Step 1: Add Credentials to .env.local

Create or edit `.env.local` file in your project root:

```env
# MEGA Drive Configuration
MEGA_EMAIL=your-email@example.com
MEGA_PASSWORD=your-mega-password
MEGA_UPLOAD_FOLDER=/Masjid Audio Archive
MEGA_SHARE_URL=https://mega.nz/folder/xxxxx
```

### Step 2: Get Your MEGA Share URL

1. Log into your MEGA account at https://mega.nz
2. Navigate to or create the folder where you want audio files uploaded
3. Right-click the folder → "Get MEGA link"
4. Copy the share URL (e.g., `https://mega.nz/folder/xxxxx#yyyyy`)
5. Paste this URL into both:
   - `.env.local` file (`MEGA_SHARE_URL`)
   - Settings UI "Share URL" field

### Step 3: Configure in Settings UI

1. Go to Settings → Cloud Drive section
2. The form will auto-fill with values from `.env.local`
3. Verify the information:
   - Provider: MEGA
   - Upload Folder Path: `/Masjid Audio Archive` (or your folder name)
   - MEGA Email: (auto-filled from .env)
   - Share URL: (paste the MEGA link from Step 2)
4. Click "Test" to verify credentials
5. Click "Save" to store configuration
6. Enable "Cloud Drive On" toggle

### Step 4: Publish Audio

1. Go to Review Queue
2. Select audio to publish
3. Edit metadata if needed
4. Check "Cloud Drive" destination
5. Click "Approve & Publish"

## How It Works

### Upload Process

1. **Download** - System downloads audio from source URL
2. **Embed Metadata** - Adds ID3 tags (title, artist, album, year, genre, category) and artwork
3. **Upload to MEGA** - Uploads tagged audio to your MEGA folder
4. **Verify Location** - Checks that the upload folder matches your Share URL
5. **Store Results** - Saves upload details including:
   - File share link (direct link to the audio file)
   - Folder share link (link to the folder)
   - File size
   - Upload timestamp
   - Location verification status

### Security

- **Browser credentials** (entered in Settings UI) are stored in localStorage (less secure)
- **.env credentials** are stored in `.env.local` file (more secure, not committed to git)
- **Priority**: System uses .env credentials if available, otherwise falls back to browser credentials
- **Recommendation**: Always use .env.local for production

### Folder Structure

The system automatically creates folders if they don't exist:

```
MEGA Root
└── Masjid Audio Archive/
    ├── fajr-05-april-2026-morning-discourses.mp3
    ├── fajr-06-april-2026-morning-discourses.mp3
    └── dhur-salaah-06-apr-2026.mp3
```

### Upload Verification

After each upload, the system:
1. Gets the folder's share link
2. Compares it with your expected Share URL
3. Logs verification status:
   - ✓ Match: "Folder location verified"
   - ✗ Mismatch: Warning with expected vs actual URLs

## Troubleshooting

### "MEGA credentials not found in .env.local file"
- Create `.env.local` file in project root
- Add MEGA_EMAIL and MEGA_PASSWORD variables
- Restart the dev server

### "Folder location mismatch"
- Check that Upload Folder Path matches the folder in your Share URL
- Example: If Share URL is for "Masjid Audio Archive", set Upload Folder Path to `/Masjid Audio Archive`
- Folder names are case-sensitive

### "MEGA authentication failed"
- Verify email and password are correct
- Check for typos (use password visibility toggle)
- Ensure your MEGA account is active

### Upload fails silently
- Check browser console for error messages
- Verify audio URL is accessible
- Ensure MEGA account has enough storage space

## File Naming

Uploaded files are automatically named based on the audio title:
- Original: "Fajr 05 April 2026 - Morning Discourses"
- Filename: "fajr-05-april-2026-morning-discourses.mp3"

## Next Steps

After successful upload:
1. Check your MEGA folder to verify the file is there
2. Click the file share link in Published Content to download/verify
3. Share the folder link with others to give them access to all recordings
