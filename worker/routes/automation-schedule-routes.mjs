import { readRequestBody, sendError, sendJson } from "../api-utils.mjs";
import {
  parseIntervalMinutes,
  readAutomationSchedule,
  writeAutomationSchedule,
} from "../automation-schedule.js";

const describeSchedule = (schedule) => {
  const minutes = parseIntervalMinutes(schedule.scanInterval);
  if (!minutes) {
    return "Auto-process is off. Choose an interval in the dashboard.";
  }
  if (schedule.paused) {
    return `Interval is every ${minutes} min, and scans are paused.`;
  }
  if (!schedule.autoApprove) {
    return `Interval is every ${minutes} min. Turn Auto-Process on to publish.`;
  }
  if (!schedule.lastRunAt) {
    return `Auto-process will run on the next container check (every ${minutes} min).`;
  }

  const nextAt = Date.parse(schedule.lastRunAt) + minutes * 60 * 1000;
  return `Auto-process every ${minutes} min. Next run after ${new Date(nextAt).toISOString()}.`;
};

export const handleAutomationSchedule = async (req, res) => {
  if (req.method === "GET") {
    try {
      const schedule = await readAutomationSchedule();
      sendJson(res, 200, {
        ok: true,
        schedule,
        message: describeSchedule(schedule),
      });
    } catch (error) {
      sendError(res, error, 500, "automation schedule read failed");
    }
    return true;
  }

  if (req.method !== "POST") {
    return false;
  }

  try {
    const body = await readRequestBody(req);
    const current = await readAutomationSchedule();
    const patch = {};

    if (body.scanInterval !== undefined) patch.scanInterval = body.scanInterval;
    if (body.autoProcess !== undefined) patch.autoProcess = body.autoProcess;
    if (body.autoApprove !== undefined) patch.autoApprove = body.autoApprove;
    if (body.paused !== undefined) patch.paused = body.paused;
    if (body.lastRunAt !== undefined) patch.lastRunAt = body.lastRunAt;

    const schedule = await writeAutomationSchedule({ ...current, ...patch });
    sendJson(res, 200, {
      ok: true,
      schedule,
      message: describeSchedule(schedule),
    });
  } catch (error) {
    sendError(res, error, 500, "automation schedule save failed");
  }

  return true;
};
