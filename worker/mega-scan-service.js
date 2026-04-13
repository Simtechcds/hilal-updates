import { File } from "megajs";

const AUDIO_FILE_PATTERN = /\.(mp3|m4a|aac|wav|ogg)$/i;

const formatBytes = (value) => {
  if (!Number.isFinite(value) || value <= 0) {
    return undefined;
  }

  const units = ["B", "KB", "MB", "GB", "TB"];
  let size = value;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex += 1;
  }

  const precision = size >= 10 || unitIndex === 0 ? 0 : 1;
  return `${size.toFixed(precision)} ${units[unitIndex]}`;
};

const patchMegaFolderRoot = (folder) => {
  const originalRequest = folder.api.request.bind(folder.api);

  folder.api.request = (req, cb) =>
    originalRequest(req, (error, response) => {
      if (response && Array.isArray(response.f)) {
        const handles = new Set(response.f.map((node) => node.h));
        const rootNode = response.f.find((node) => node.t === 1 && node.p && !handles.has(node.p));

        if (rootNode?.k && rootNode.k.split(":")[0] !== rootNode.h) {
          rootNode.k = `${rootNode.h}:${rootNode.k}`;
        }
      }

      cb(error, response);
    });
};

const collectAudioFiles = (node, folderNames = []) => {
  if (!node) {
    return [];
  }

  if (!node.children) {
    return AUDIO_FILE_PATTERN.test(node.name ?? "") ? [{ file: node, folderNames }] : [];
  }

  const nextFolderNames = node.name ? [...folderNames, node.name] : folderNames;
  return node.children.flatMap((child) => collectAudioFiles(child, nextFolderNames));
};

const inferMegaSection = ({ folderNames, title }) => {
  const value = [...folderNames, title].join(" ").toLowerCase();

  if (value.includes("morning")) {
    return "Morning";
  }

  if (/jumu|jumuah|jummuah/.test(value)) {
    return "Jumuah";
  }

  if (/shubg/.test(value)) {
    return "Shubguzarie";
  }

  if (value.includes("ramadaan") || value.includes("ramadan")) {
    return "Ramadaan";
  }

  if (value.includes("special")) {
    return "Special";
  }

  if (value.includes("hifz")) {
    return "Hifz";
  }

  return folderNames.at(-1) || "Other";
};

export const scanMegaSharedFolder = async ({ shareUrl, limit = 20 }) => {
  const folder = File.fromURL(shareUrl);
  patchMegaFolderRoot(folder);

  const loadedFolder = await folder.loadAttributes();
  const files = collectAudioFiles(loadedFolder)
    .sort((left, right) => (right.file.timestamp ?? 0) - (left.file.timestamp ?? 0));

  const seenTitles = new Set();
  const items = [];

  for (const entry of files) {
    if (items.length >= limit) {
      break;
    }

    const file = entry.file;
    const title = file.name ?? "Unknown audio";
    const dedupeKey = title.trim().toLowerCase();
    const section = inferMegaSection({ folderNames: entry.folderNames, title });

    if (seenTitles.has(dedupeKey)) {
      continue;
    }

    seenTitles.add(dedupeKey);

    let audioUrl;
    try {
      audioUrl = await file.link({});
    } catch {
      audioUrl = undefined;
    }

    items.push({
      id: audioUrl ?? `${file.downloadId}-${dedupeKey}`,
      title,
      recordedAt: file.timestamp ? new Date(file.timestamp * 1000).toISOString() : undefined,
      size: formatBytes(file.size),
      audioUrl,
      section,
    });
  }

  return {
    sourceName: "Mega Drive",
    provider: "mega-drive",
    scanUrl: shareUrl,
    scannedAt: new Date().toISOString(),
    transport: "live",
    status: items.length > 0 ? "success" : "empty",
    message:
      items.length > 0
        ? `Loaded ${items.length} unique audio file${items.length === 1 ? "" : "s"} from the MEGA shared folder.`
        : "The MEGA shared folder responded, but no audio files were detected.",
    items,
  };
};
