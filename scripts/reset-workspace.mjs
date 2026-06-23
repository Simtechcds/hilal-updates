import { resetWorkspaceDataFiles } from "../worker/reset-workspace-data.js";

await resetWorkspaceDataFiles();
console.log("Workspace publish data cleared (example files kept).");
