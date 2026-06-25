/**
 * Quick Phase 1 test: shared folders first vs authenticated scan timing.
 * Run: node scripts/test-mega-scan-phase1.mjs
 */
import { performance } from "node:perf_hooks";
import { scanMegaAccountFolders, scanMegaSharedFolder } from "../worker/mega-scan-service.js";
import { MEGA_FOLDER_SHARE_URLS } from "../worker/mega-shared-utils.js";

const LIMIT = 30;

const timed = async (label, fn) => {
  const start = performance.now();
  const result = await fn();
  const ms = Math.round(performance.now() - start);
  const items = result?.items?.length ?? 0;
  const message = result?.message?.slice(0, 80) ?? "(no result)";
  console.log(`[${label}] ${ms}ms — ${items} items — ${message}`);
  return { ms, items, result };
};

console.log("MEGA Phase 1 scan test\n");

const sharedRuns = await Promise.all(
  MEGA_FOLDER_SHARE_URLS.map((shareUrl, index) =>
    timed(`shared-${index + 1}`, () => scanMegaSharedFolder({ shareUrl, limit: LIMIT })),
  ),
);

const sharedTotalMs = Math.max(...sharedRuns.map((run) => run.ms));
const sharedTotalItems = sharedRuns.reduce((sum, run) => sum + run.items, 0);
console.log(`\nShared (parallel): ~${sharedTotalMs}ms wall, ${sharedTotalItems} items total\n`);

await timed("authenticated-all", () =>
  scanMegaAccountFolders({ limit: LIMIT * MEGA_FOLDER_SHARE_URLS.length }),
);

console.log("\nPhase 1 behaviour: use shared when sharedTotalItems > 0 (skip auth login).");
console.log(
  `Speedup: shared ~${sharedTotalMs}ms vs auth (see authenticated-all above) — Phase 1 skips auth when shares return items.`,
);

// megajs keeps an authenticated session open; without an explicit exit the process can
// hang on background API calls until a connect timeout (~2h+ observed on Windows).
process.exit(0);
