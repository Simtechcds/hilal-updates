import dotenv from "dotenv";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const projectRoot = path.resolve(__dirname, "..", "..");

export const resolveFromRoot = (...segments) => path.resolve(projectRoot, ...segments);

dotenv.config({ path: resolveFromRoot(".env.local") });
dotenv.config({ path: resolveFromRoot(".env") });

export const readJson = async (filePath) => JSON.parse(await readFile(filePath, "utf8"));

export const writeJson = async (filePath, value) => {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
};

export const normalizeValue = (value) =>
  String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

export const getTimestamp = () => new Date().toISOString();

export const getOutputResultPath = (jobId) => resolveFromRoot("data", "publish-results", `${jobId}.result.json`);

export const createProviderEpisodeId = (jobId) => `captivate_${jobId}_${Date.now()}`;

/** Captivate API base URL — single source of truth for all captivate modules. */
export const CAPTIVATE_API_BASE_URL = "https://api.captivate.fm";
