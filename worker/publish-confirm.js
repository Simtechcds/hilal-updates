/**
 * 23:30 SAST look at the 23:00 plan.
 * A container that is still inside its 15 minutes is left alone.
 * A container that finished sends its lectures again so the published email can go out.
 * A container that never finished is started once more.
 */

export const PLAN_FRESH_MS = 90 * 60 * 1000;
export const STILL_RUNNING_MS = 18 * 60 * 1000;

/** Leftovers that must start another pass: cutoff wait list, or a publish stopped for the email. */
export const isLeftoverPublishReason = (reason) =>
  /still waiting|stopped so the run can send/i.test(String(reason || ""));

const waitingCount = (review) =>
  (Array.isArray(review?.run?.notUpdated) ? review.run.notUpdated : []).filter((row) =>
    isLeftoverPublishReason(row?.reason),
  ).length;

/**
 * @param {{ plan: { planId?: string, at?: string, containers?: string[] }, now: number, statuses?: Record<string, any>, reviews?: Record<string, any> }} input
 */
export const confirmPlanGroups = ({ plan, now, statuses = {}, reviews = {} }) => {
  const at = Date.parse(plan?.at || "");
  const containers = Array.isArray(plan?.containers) ? plan.containers.map((name) => String(name)) : [];
  if (!plan?.planId || !Number.isFinite(at) || now < at || now - at > PLAN_FRESH_MS || containers.length === 0) {
    return { retry: [], resend: [], running: [] };
  }

  const retry = [];
  const resend = [];
  const running = [];
  for (const group of containers) {
    const status = statuses[group];
    const samePlan = status?.planId === plan.planId;
    const started = samePlan ? Date.parse(status.startedAt || "") : NaN;
    const stillRunning =
      samePlan &&
      !status.finishedAt &&
      Number.isFinite(started) &&
      now - started >= 0 &&
      now - started < STILL_RUNNING_MS;
    if (stillRunning) {
      running.push(group);
      continue;
    }

    const leftover = waitingCount(reviews[group]);
    const finished = samePlan && status.done === true && Boolean(status.finishedAt) && leftover === 0;
    if (finished) {
      resend.push(group);
      continue;
    }

    const previousPass = samePlan ? Number(status.pass) || 0 : 0;
    if (previousPass >= 4) continue;
    retry.push({ group, pass: previousPass > 0 ? previousPass + 1 : 1 });
  }
  return { retry, resend, running };
};
