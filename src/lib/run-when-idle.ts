/** Run work after the browser is idle so clicks and playback stay responsive. */
export const runWhenIdle = (work: () => void, timeout = 1500) => {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(work, { timeout });
    return () => window.cancelIdleCallback(id);
  }

  const timer = window.setTimeout(work, 0);
  return () => window.clearTimeout(timer);
};
