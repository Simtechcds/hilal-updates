import { getApiUrl } from "@/lib/api-client";

export type PipelineProgressEvent = {
  step: string;
  status?: string;
  message?: string;
  percent?: number;
};

const parseProgressLine = (line: string): PipelineProgressEvent | null => {
  if (!line.startsWith("PROGRESS:")) {
    return null;
  }

  try {
    return JSON.parse(line.slice("PROGRESS:".length)) as PipelineProgressEvent;
  } catch {
    return null;
  }
};

export type PrepareAudioDownloadInput = {
  audioUrl: string;
  title: string;
  artist: string;
  album: string;
  year: string;
  genre: string;
  category: string;
  thumbnail?: string;
  artworkBlob?: Blob | null;
  onProgress?: (event: PipelineProgressEvent) => void;
};

export const downloadPreparedAudio = async ({
  audioUrl,
  title,
  artist,
  album,
  year,
  genre,
  category,
  thumbnail,
  artworkBlob,
  onProgress,
}: PrepareAudioDownloadInput): Promise<Blob> => {
  const formData = new FormData();
  formData.append("stream", "1");
  formData.append("audioUrl", audioUrl);
  formData.append("title", title);
  formData.append("artist", artist);
  formData.append("album", album);
  formData.append("year", year);
  formData.append("genre", genre);
  formData.append("category", category);
  if (thumbnail) formData.append("thumbnail", thumbnail);
  if (artworkBlob) formData.append("artwork", artworkBlob, "artwork.webp");

  const response = await fetch(getApiUrl("/api/embed-metadata"), {
    method: "POST",
    body: formData,
  });

  const contentType = response.headers.get("content-type") ?? "";

  if (!response.ok && !contentType.includes("application/vnd.hilal.audio-progress")) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error || "Failed to prepare audio for download.");
  }

  if (!response.body) {
    throw new Error("No response body received from prepare-audio endpoint.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let textBuffer = "";
  let binaryMode = false;
  const binaryChunks: Uint8Array[] = [];

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    if (!value) {
      continue;
    }

    if (binaryMode) {
      binaryChunks.push(value);
      continue;
    }

    textBuffer += decoder.decode(value, { stream: true });

    let newlineIndex = textBuffer.indexOf("\n");
    while (newlineIndex >= 0) {
      const line = textBuffer.slice(0, newlineIndex);
      textBuffer = textBuffer.slice(newlineIndex + 1);

      if (line === "BINARY:") {
        binaryMode = true;
        if (textBuffer.length > 0) {
          binaryChunks.push(new TextEncoder().encode(textBuffer));
          textBuffer = "";
        }
        break;
      }

      const event = parseProgressLine(line);
      if (event) {
        if (event.step === "error" || event.status === "error") {
          throw new Error(event.message || "Audio preparation failed.");
        }
        onProgress?.(event);
      }

      newlineIndex = textBuffer.indexOf("\n");
    }

    if (binaryMode && textBuffer.length > 0) {
      binaryChunks.push(new TextEncoder().encode(textBuffer));
      textBuffer = "";
    }
  }

  if (!binaryMode) {
    if (!response.ok) {
      throw new Error("Audio preparation failed before download was ready.");
    }

    const fallbackBlob = await response.blob();
    if (fallbackBlob.size < 1024) {
      throw new Error("Tagged audio file is empty. Check that the source URL is still valid.");
    }
    return fallbackBlob;
  }

  const blob = new Blob(binaryChunks, { type: "audio/mpeg" });
  if (blob.size < 1024) {
    throw new Error("Tagged audio file is empty. Check that the source URL is still valid.");
  }

  return blob;
};
