import { apiFetch, readApiJson } from "@/lib/api-client";
import type { AutomationSettings } from "@/lib/automation-settings";

export type AutomationSchedulePayload = AutomationSettings & {
  paused: boolean;
};

/** Tell the API which interval the Modal container should follow. */
export const pushAutomationSchedule = async (schedule: AutomationSchedulePayload) => {
  try {
    await apiFetch("/api/automation-schedule", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(schedule),
    });
  } catch {
    // The dashboard keeps its own timer if the API is unreachable.
  }
};

/** The schedule Modal follows, or null when Railway has none saved yet. */
export const pullAutomationSchedule = async (): Promise<AutomationSchedulePayload | null> => {
  try {
    const response = await apiFetch("/api/automation-schedule");
    if (!response.ok) return null;
    const payload = await readApiJson<{
      schedule?: Partial<AutomationSchedulePayload> & { updatedAt?: string | null };
    }>(response);
    const schedule = payload?.schedule;
    if (!schedule?.updatedAt || typeof schedule.scanInterval !== "string") return null;
    return {
      scanInterval: schedule.scanInterval,
      autoProcess: Boolean(schedule.autoProcess),
      autoApprove: Boolean(schedule.autoApprove),
      paused: Boolean(schedule.paused),
    };
  } catch {
    return null;
  }
};
