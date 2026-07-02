/**
 * Lightweight timestamped logger for worker processes.
 * Each log line is prefixed with an ISO-8601 UTC timestamp for easier
 * correlation in Railway / cloud log aggregators.
 *
 * Usage:
 *   import { log, logError, logWarn } from "./worker-logger.js";
 *   log("[MEGA Upload] Starting upload:", fileName);
 */

const ts = () => new Date().toISOString();

export const log = (...args) => console.log(`[${ts()}]`, ...args);
export const logWarn = (...args) => console.warn(`[${ts()}]`, ...args);
export const logError = (...args) => console.error(`[${ts()}]`, ...args);
