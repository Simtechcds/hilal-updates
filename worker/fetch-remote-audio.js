const isLikelyMp3Buffer = (buffer) => {
  if (!buffer || buffer.length < 256) {
    return false;
  }

  if (buffer[0] === 0x49 && buffer[1] === 0x44 && buffer[2] === 0x33) {
    return true;
  }

  return buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0;
};

export const fetchRemoteAudioBuffer = async (url) => {
  if (!url || !/^https?:\/\//i.test(url)) {
    throw new Error("A valid http(s) audio URL is required.");
  }

  const response = await fetch(url, {
    headers: {
      "User-Agent": "hilal-updates-audio-fetch/1.0",
      Accept: "audio/mpeg,audio/*,*/*",
    },
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`Failed to download audio (HTTP ${response.status}).`);
  }

  const buffer = Buffer.from(await response.arrayBuffer());

  if (!isLikelyMp3Buffer(buffer)) {
    throw new Error("Downloaded file does not look like a valid MP3.");
  }

  return buffer;
};
