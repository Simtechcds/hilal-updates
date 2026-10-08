import { apiFetch } from "@/lib/api-client";
import type { SourceScanItem } from "@/lib/audio-sources/index";
import type { MegaFolderLink } from "@/lib/mega-folder-links";

const UNDISCLOSED_TITLE_PATTERN = /^undecrypted mega audio/i;

export type MegaVerifySectionReport = {
  section: string;
  shareUrl: string;
  sharedCount: number;
  accountCount: number;
  sharedNeedsRepair: number;
  accountNeedsRepair: number;
  status: "ok" | "needs_repair" | "mismatch" | "error";
  error?: string;
  message: string;
};

export type MegaVerifyReport = {
  ok: boolean;
  authenticated: boolean;
  needsRepairCount: number;
  mismatchCount: number;
  errorCount: number;
  sections: MegaVerifySectionReport[];
  message: string;
};

export type MegaRepairResult = {
  ok: boolean;
  title: string;
  audioUrl?: string;
  size?: number;
  section?: string;
  message: string;
  dryRun?: boolean;
};

export type MegaSessionStatus = {
  connected: boolean;
  name: string;
  savedAt: string | null;
};

const readMegaError = async (response: Response, fallback: string) => {
  const payload = (await response.json().catch(() => ({}))) as { error?: string; errorMessage?: string };
  return payload.errorMessage || payload.error || fallback;
};

export const readMegaSessionStatus = async (): Promise<MegaSessionStatus> => {
  const response = await apiFetch("/api/mega-session");
  const payload = (await response.json()) as MegaSessionStatus & { ok?: boolean; errorMessage?: string };
  if (!response.ok) {
    throw new Error(payload.errorMessage || "MEGA session status unavailable.");
  }
  return {
    connected: Boolean(payload.connected),
    name: payload.name || "",
    savedAt: payload.savedAt ?? null,
  };
};

export const connectMegaSession = async ({
  email,
  password,
  secondFactorCode,
}: {
  email: string;
  password: string;
  secondFactorCode?: string;
}): Promise<MegaSessionStatus> => {
  const response = await apiFetch("/api/mega-connect", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      password,
      secondFactorCode: secondFactorCode || undefined,
    }),
  });
  if (!response.ok) {
    throw new Error(await readMegaError(response, "MEGA connect failed."));
  }
  const payload = (await response.json()) as MegaSessionStatus;
  return {
    connected: Boolean(payload.connected),
    name: payload.name || "",
    savedAt: payload.savedAt ?? null,
  };
};

export const MEGA_SESSION_CONNECTED_EVENT = "hilal-mega-session-connected";

/** Read real filenames for files MEGA left unnamed. Used once after Connect. */
export const refreshMegaNames = async (): Promise<void> => {
  const response = await apiFetch("/api/mega-refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ force: true }),
  });
  if (!response.ok) {
    throw new Error(await readMegaError(response, "MEGA filenames could not be read."));
  }
};

export const forgetMegaSession = async (): Promise<void> => {
  const response = await apiFetch("/api/mega-session", { method: "DELETE" });
  if (!response.ok) {
    throw new Error(await readMegaError(response, "Could not forget the MEGA session."));
  }
};

export const isMegaItemNeedsRepair = (item: Pick<SourceScanItem, "title" | "needsRepair">) =>
  Boolean(item.needsRepair || UNDISCLOSED_TITLE_PATTERN.test(item.title ?? ""));

export const repairMegaItem = async ({
  shareUrl,
  section,
  audioUrl,
  megaFileId,
  megaTimestamp,
  dryRun = false,
}: {
  shareUrl: string;
  section?: string;
  audioUrl?: string;
  megaFileId?: string;
  megaTimestamp?: number;
  dryRun?: boolean;
}): Promise<MegaRepairResult> => {
  const response = await apiFetch("/api/mega-repair", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      shareUrl,
      section,
      audioUrl,
      megaFileId,
      megaTimestamp,
      dryRun,
    }),
  });

  const payload = (await response.json()) as {
    ok: boolean;
    error?: string;
    result?: MegaRepairResult;
  };

  if (!response.ok || !payload.ok || !payload.result) {
    throw new Error(payload.error ?? "MEGA repair failed.");
  }

  return payload.result;
};

export const verifyMegaShares = async ({
  folderLinks,
  limit = 100,
}: {
  folderLinks: MegaFolderLink[];
  limit?: number;
}): Promise<MegaVerifyReport> => {
  const params = new URLSearchParams({
    limit: String(limit),
    folderLinks: JSON.stringify(folderLinks),
  });
  const response = await apiFetch(`/api/mega-verify?${params.toString()}`);
  const payload = (await response.json()) as {
    ok: boolean;
    error?: string;
    report?: MegaVerifyReport;
  };

  if (!response.ok || !payload.report) {
    throw new Error(payload.error ?? "MEGA verify failed.");
  }

  return payload.report;
};

export const resolveMegaShareUrlForItem = (
  item: SourceScanItem,
  folderLinks: MegaFolderLink[],
): string | undefined => {
  if (item.megaShareUrl) {
    return item.megaShareUrl;
  }

  if (item.section) {
    return folderLinks.find((folder) => folder.section === item.section)?.shareUrl;
  }

  return folderLinks[0]?.shareUrl;
};
