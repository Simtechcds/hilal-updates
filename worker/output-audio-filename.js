/**
 * Filename for local download, Captivate, Dropbox, and any other publish export.
 * Always built from the published episode title — never the MEGA/Masjid source name.
 *
 * Example: "02 August 2026 - Morning Discourses - Mufti Yusuf Desai.mp3"
 */
export const buildOutputAudioFileName = (title) => {
  const base = String(title ?? "audio")
    .replace(/[^a-zA-Z0-9\s\-_]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  return `${base || "audio"}.mp3`;
};
