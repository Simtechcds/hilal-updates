import { apiFetch } from "@/lib/api-client";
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
