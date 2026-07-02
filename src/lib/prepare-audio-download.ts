import { apiFetch } from "@/lib/api-client";

export type PipelineProgressEvent = {
  step: string;
  status?: string;
  message?: string;
  percent?: number;
};

const BINARY_MARKER_TEXT = "BINARY:\n";
const BINARY_MARKER_BYTE_LENGTH = new TextEncoder().encode(BINARY_MARKER_TEXT).length;
const MAX_PENDING_PROGRESS_BYTES = 64 * 1024;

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

const concatUint8Arrays = (chunks: Uint8Array[]) => {
  const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const merged = new Uint8Array(totalLength);
  let offset = 0;

  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }

  return merged;
};

const findBinaryMarkerIndex = (haystack: Uint8Array) => {
  const text = new TextDecoder().decode(haystack);
  const index = text.indexOf(BINARY_MARKER_TEXT);
  return index >= 0 ? index : -1;
};

const pendingProgressByteLength = (chunks: Uint8Array[]) =>
  chunks.reduce((sum, chunk) => sum + chunk.length, 0);

const parseProgressText = (
  text: string,
  onProgress?: (event: PipelineProgressEvent) => void,
) => {
  for (const line of text.split("\n")) {
    if (!line.trim()) {
      continue;
    }

    const event = parseProgressLine(line);
    if (!event) {
      continue;
    }

    if (event.step === "error" || event.status === "error") {
      throw new Error(event.message || "Audio preparation failed.");
    }

    onProgress?.(event);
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
  savePreparedKey?: string;
  onProgress?: (event: PipelineProgressEvent) => void;
  signal?: AbortSignal;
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
  savePreparedKey,
  onProgress,
  signal,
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
  if (savePreparedKey) formData.append("savePreparedKey", savePreparedKey);

  const response = await apiFetch("/api/embed-metadata", {
    method: "POST",
    body: formData,
    signal,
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
  const progressDecoder = new TextDecoder();
  let pendingProgressChunks: Uint8Array[] = [];
  const binaryChunks: Uint8Array[] = [];
  let inBinaryMode = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }

    if (!value) {
      continue;
    }

    if (inBinaryMode) {
      binaryChunks.push(value);
      continue;
    }

    pendingProgressChunks.push(value);

    if (pendingProgressByteLength(pendingProgressChunks) > MAX_PENDING_PROGRESS_BYTES) {
      throw new Error("Audio preparation stream did not reach download data in time.");
    }

    const combined = concatUint8Arrays(pendingProgressChunks);
    const markerIndex = findBinaryMarkerIndex(combined);

    if (markerIndex >= 0) {
      const progressText = progressDecoder.decode(combined.subarray(0, markerIndex));
      parseProgressText(progressText, onProgress);

      inBinaryMode = true;
      const audioStart = markerIndex + BINARY_MARKER_BYTE_LENGTH;
      if (audioStart < combined.length) {
        binaryChunks.push(combined.subarray(audioStart));
      }
      pendingProgressChunks = [];
      continue;
    }

    const lastNewline = combined.lastIndexOf(0x0a);
    if (lastNewline >= 0) {
      const completeText = progressDecoder.decode(combined.subarray(0, lastNewline + 1));
      parseProgressText(completeText, onProgress);
      pendingProgressChunks = [combined.subarray(lastNewline + 1)];
    }
  }

  if (!inBinaryMode) {
    if (pendingProgressChunks.length > 0) {
      parseProgressText(progressDecoder.decode(concatUint8Arrays(pendingProgressChunks)), onProgress);
    }

    if (!response.ok) {
      throw new Error("Audio preparation failed before download was ready.");
    }

    const fallbackBlob = await response.blob();
    if (fallbackBlob.size < 1024) {
      throw new Error("Tagged audio file is empty. Check that the source URL is still valid.");
    }
    return fallbackBlob;
  }

  const blob = new Blob(binaryChunks as BlobPart[], { type: "audio/mpeg" });
  if (blob.size < 1024) {
    throw new Error("Tagged audio file is empty. Check that the source URL is still valid.");
  }

  return blob;
};
