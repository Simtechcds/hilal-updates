import path from "node:path";
import fs from "node:fs/promises";
import { resolveFromRoot } from "./captivate/shared.js";

const sanitizeKey = (key) => String(key ?? "audio").replace(/[^a-zA-Z0-9_-]/g, "_") || "audio";

const getPreparedDir = () => resolveFromRoot("data", "temp", "prepared");

export const getPreparedAudioPath = (key) => path.join(getPreparedDir(), `${sanitizeKey(key)}.mp3`);

export const savePreparedAudio = async (key, buffer) => {
  const safeKey = sanitizeKey(key);
  const dir = getPreparedDir();
  await fs.mkdir(dir, { recursive: true });
  const filePath = path.join(dir, `${safeKey}.mp3`);
  await fs.writeFile(filePath, buffer);
  return safeKey;
};

export const readPreparedAudio = async (key) => fs.readFile(getPreparedAudioPath(key));

export const preparedAudioExists = async (key) => {
  try {
    await fs.access(getPreparedAudioPath(key));
    return true;
  } catch {
    return false;
  }
};

export const deletePreparedAudio = async (key) => {
  try {
    await fs.unlink(getPreparedAudioPath(key));
  } catch {
    // ignore missing files
  }
};
