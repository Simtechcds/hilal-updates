import { apiFetch, readApiJson } from "@/lib/api-client";
import type { AutomationSettings } from "@/lib/automation-settings";

export type ModalSchedule = AutomationSettings & {
  paused: boolean;
  lastRunAt: string | null;
  updatedAt: string | null;
};

export type PendingScheduleChange = {
  change: AutomationSettings & { paused: boolean };
  requestedAt: string;
  expiresAt: string;
  sentTo: string[];
};

/** What Railway holds for the Modal worker. Modal reads the same schedule at each wake. */
export type ModalScheduleState = {
  schedule: ModalSchedule;
  nextRunAt: string | null;
  runHours: number[];
  pending: PendingScheduleChange | null;
  message: string;
};

type ScheduleResponse = Partial<ModalScheduleState> & { ok?: boolean; error?: string };

const toState = (payload: ScheduleResponse | null): ModalScheduleState | null => {
  const schedule = payload?.schedule;
  if (!schedule || typeof schedule.scanInterval !== "string") return null;
  return {
    schedule: {
      scanInterval: schedule.scanInterval,
      autoProcess: Boolean(schedule.autoProcess),
      autoApprove: Boolean(schedule.autoApprove),
      paused: Boolean(schedule.paused),
      lastRunAt: schedule.lastRunAt ?? null,
      updatedAt: schedule.updatedAt ?? null,
    },
    nextRunAt: payload.nextRunAt ?? null,
    runHours: Array.isArray(payload.runHours) ? payload.runHours : [],
    pending: payload.pending ?? null,
    message: payload.message ?? "",
  };
};

export const fetchModalSchedule = async (): Promise<ModalScheduleState | null> => {
  try {
    const response = await apiFetch("/api/automation-schedule");
    if (!response.ok) return null;
    return toState(await readApiJson<ScheduleResponse>(response));
  } catch {
    return null;
  }
};

const postScheduleRequest = async (body: object): Promise<ModalScheduleState> => {
  const response = await apiFetch("/api/automation-schedule/request", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await readApiJson<ScheduleResponse>(response).catch(() => null);
  const state = response.ok ? toState(payload) : null;
  if (!state) throw new Error(payload?.error || `The schedule service answered ${response.status}.`);
  return state;
};

/** Emails an approve link. Nothing changes on Modal until someone opens it and approves. */
export const requestModalScheduleChange = (settings: AutomationSettings) => postScheduleRequest(settings);

export const cancelModalScheduleChange = () => postScheduleRequest({ cancel: true });
