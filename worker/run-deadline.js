/** Stop waiting so a scheduled run can still send its email before Modal kills it. */
export const withDeadline = async (work, ms, message = "Stopped so the run can send its email") => {
  const limit = Number(ms);
  if (!Number.isFinite(limit) || limit <= 0) {
    throw new Error(message);
  }

  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(work),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), limit);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
};
